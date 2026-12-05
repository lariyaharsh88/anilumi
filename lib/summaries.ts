/**
 * AniLumi's own spoiler-free summaries for the most important anime pages (data/summaries.json), written fresh and
 * fact-checked against two sources, in place of Kitsu's synopsis (the same text as every other database). Draft
 * until a person reviews the file.
 * Bundled (Cloudflare Workers have no file system); dynamically imported and parsed once per isolate, on
 * first use, so isolates that never render an anime page never pay this file's ~2.2MB parse cost (a
 * top-level `import` would have been evaluated for every isolate regardless of route).
 * The in-flight promise itself is cached (not just its resolved value), so concurrent callers on the same
 * isolate share one parse instead of each redundantly re-parsing (that duplication, compounding under load,
 * is what caused a CPU-time-limit incident the first time this was tried — 5 Dec 2026). A rejected load
 * clears the cache so a later request can retry instead of being stuck forever.
 */
type Entry = { summary: string; sources: string[]; confidence: "high" | "medium"; notes?: string };
type Data = { checked: string | null; reviewed: string | null; anime: Record<string, Entry> };
let pending: Promise<Data> | null = null;

function load(): Promise<Data> {
  if (!pending) {
    pending = (async () => (await import("@/data/summaries.json")).default as unknown as Data)()
      .catch((e) => { pending = null; throw e; });
  }
  return pending;
}

export const summariesChecked = async (): Promise<string | null> => (await load()).checked;
export const summariesReviewed = async (): Promise<string | null> => (await load()).reviewed;
export const summaryFor = async (slug: string): Promise<Entry | null> => (await load()).anime[slug] ?? null;
