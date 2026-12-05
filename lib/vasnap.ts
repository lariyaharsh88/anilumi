/**
 * Monthly snapshot of the most-followed voice actors (data/voice-actors.json, built by
 * scripts/fetch-voice-actors.mts): the hub list plus each profile in the shape getVoiceActor returns.
 * From Render's shared IPs AniList often refuses or rate-limits, and voice-actor pages used to answer 500.
 * Bundled (Cloudflare Workers have no file system); dynamically imported and parsed once per isolate, on
 * first use, so isolates that never serve a voice-actor page never pay this file's ~3.3MB parse cost (a
 * top-level `import` would have been evaluated for every isolate regardless of route).
 * The in-flight promise itself is cached (not just its resolved value), so concurrent callers on the same
 * isolate share one parse instead of each redundantly re-parsing (that duplication, compounding under load,
 * is what caused a CPU-time-limit incident the first time this was tried — 5 Dec 2026). A rejected load
 * clears the cache so a later request can retry instead of being stuck forever.
 */
import type { PopularVa, VoiceActor } from "./anilist";

import { packJson, unpackJson, unpackInPlace } from "./snapjson";
export { IMG_PREFIX } from "./snapjson";

type Snap = { generated: string; hub: PopularVa[]; people: Record<string, VoiceActor> };
let pending: Promise<Snap> | null = null;

function load(): Promise<Snap> {
  if (!pending) {
    pending = (async () => {
      const data = (await import("@/data/voice-actors.json")).default;
      const d = data as unknown as Partial<Snap>;
      return d.people ? unpackInPlace(d as Snap) : { generated: "", hub: [], people: {} }; // empty: live AniList
    })().catch((e) => { pending = null; throw e; });
  }
  return pending;
}

/** JSON for the snapshot file, with image URLs shortened. Pure. */
export const packSnapshot = (s: Snap): string => packJson(s);

/** Inverse of packSnapshot. Pure. */
export const unpackSnapshot = (raw: string): Snap => unpackJson<Snap>(raw);

export const popularFromSnapshot = async (): Promise<PopularVa[]> => (await load()).hub;
export const voiceActorFromSnapshot = async (id: number): Promise<VoiceActor | null> => (await load()).people[String(id)] ?? null;
