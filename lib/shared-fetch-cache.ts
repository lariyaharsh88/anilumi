import { createHash } from "node:crypto";
import type { CacheEntryType, CacheValue, IncrementalCache, WithLastModified } from "@opennextjs/aws/types/overrides.js";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Incremental cache for OpenNext (open-next.config.ts). Rendered pages are NOT cached here: the edge Worker
 * (edge/worker.js) already keeps every page, and this app is only reached on an edge miss, so the per-build R2 page
 * cache was a second copy that cost an R2 write per render and grew by a full site per deploy (850 GB, Nov 2026).
 * Fetch results (Kitsu, AniList, Jikan…) are kept under one key space shared by every build:
 * OpenNext prefixes all keys with the build id, so each deploy started with no cached API responses and every
 * first visit rendered against the live APIs (2-10 s, and AniList's rate limit). The cached value is the raw
 * response with its own revalidate time, which doesn't depend on the build. No unstable_cache in this app, so
 * every "fetch" entry is a plain fetch().
 *
 * Storage: Workers KV (NEXT_FETCH_CACHE_KV) since 7 Dec 2026, because R2 was switched off on 5 Dec and the card on
 * file can't pass Cloudflare's $0 check to turn it back on. R2 (NEXT_INC_CACHE_R2_BUCKET) is still read and written
 * if it is bound and KV isn't. With neither, there is simply no shared fetch cache.
 */
type Bucket = {
  get(key: string): Promise<{ json<T>(): Promise<T>; uploaded: Date } | null>;
  put(key: string, value: string): Promise<unknown>;
};
type Kv = {
  getWithMetadata<V, M>(key: string, type: "json"): Promise<{ value: V | null; metadata: M | null }>;
  put(key: string, value: string, opts?: { metadata?: unknown }): Promise<void>;
};
type Env = { NEXT_FETCH_CACHE_KV?: Kv; NEXT_INC_CACHE_R2_BUCKET?: Bucket; NEXT_INC_CACHE_R2_PREFIX?: string };

function env(): Env {
  return getCloudflareContext().env as unknown as Env;
}

export function sharedFetchKey(key: string, prefix = "incremental-cache"): string {
  return `${prefix}/shared/${createHash("sha256").update(key).digest("hex")}.fetch`;
}

const cache: IncrementalCache = {
  name: "anilumi-shared-fetch",
  async get<T extends CacheEntryType = "cache">(key: string, cacheType?: T): Promise<WithLastModified<CacheValue<T>> | null> {
    if (cacheType !== "fetch") return null; // pages: always a fresh render (the edge caches them)
    const { NEXT_FETCH_CACHE_KV: kv, NEXT_INC_CACHE_R2_BUCKET: r2, NEXT_INC_CACHE_R2_PREFIX: prefix } = env();
    const k = sharedFetchKey(key, prefix || undefined);
    try {
      if (kv) {
        const { value, metadata } = await kv.getWithMetadata<CacheValue<T>, { t?: number }>(k, "json");
        return value ? { value, lastModified: metadata?.t ?? 0 } : null;
      }
      if (!r2) return null;
      const obj = await r2.get(k);
      return obj ? { value: await obj.json<CacheValue<T>>(), lastModified: obj.uploaded.getTime() } : null;
    } catch {
      return null;
    }
  },
  async set<T extends CacheEntryType = "cache">(key: string, value: CacheValue<T>, cacheType?: T): Promise<void> {
    if (cacheType !== "fetch") return;
    const { NEXT_FETCH_CACHE_KV: kv, NEXT_INC_CACHE_R2_BUCKET: r2, NEXT_INC_CACHE_R2_PREFIX: prefix } = env();
    const k = sharedFetchKey(key, prefix || undefined);
    try {
      // KV allows one write per second per key; a concurrent second write throws and is ignored below.
      if (kv) await kv.put(k, JSON.stringify(value), { metadata: { t: Date.now() } });
      else await r2?.put(k, JSON.stringify(value));
    } catch {
      /* a failed write only costs a refetch */
    }
  },
  delete: async () => {},
};

export default cache;
