/**
 * Monthly snapshot of the most-followed anime's casts (data/casts.json, built by scripts/fetch-casts.mts).
 * Bundled (Cloudflare Workers have no file system); dynamically imported and parsed once per isolate, on
 * first use, so isolates that never serve a cast page never pay this file's ~2.3MB parse cost (a top-level
 * `import` would have been evaluated for every isolate regardless of route).
 */
import type { Cast, CastEntry, Va } from "./anilist";

type P = [number, string, string | null, string | null] | null;
type Raw = { t: number; e: { r: "M" | "S" | "B"; c: [number, string, string | null, string | null, number]; jp: P; en: P; o: number }[] };
let casts: Record<string, Raw> | null = null;

async function load(): Promise<Record<string, Raw>> {
  if (casts) return casts;
  const data = (await import("@/data/casts.json")).default;
  casts = (data as unknown as { casts?: Record<string, Raw> }).casts ?? {}; // empty: everything falls back to live AniList
  return casts;
}

const ROLE = { M: "MAIN", S: "SUPPORTING", B: "BACKGROUND" } as const;
const va = (p: P): Va | null => (p ? { id: p[0], name: p[1], native: p[2], image: p[3] } : null);

/** The snapshot cast for an AniList anime id (first `perPage` characters), or null if it isn't in the snapshot. */
/** True when the monthly snapshot has a cast for this AniList id (the sitemap only lists cast pages with data). */
export const hasSnapshotCast = async (anilistId: number) => ((await load())[String(anilistId)]?.e.length ?? 0) > 0;

export async function castFromSnapshot(anilistId: number, perPage = 25): Promise<Cast | null> {
  const raw = (await load())[String(anilistId)];
  if (!raw || perPage > 25) return null;
  const entries: CastEntry[] = raw.e.slice(0, perPage).map((x) => ({
    character: { id: x.c[0], name: x.c[1], native: x.c[2], image: x.c[3], favourites: x.c[4] },
    role: ROLE[x.r],
    jp: va(x.jp),
    en: va(x.en),
    otherDubs: x.o,
  }));
  return { anilistId, total: raw.t, entries };
}
