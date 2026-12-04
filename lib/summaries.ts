/**
 * AniLumi's own spoiler-free summaries for the most important anime pages (data/summaries.json), written fresh and
 * fact-checked against two sources, in place of Kitsu's synopsis (the same text as every other database). Draft
 * until a person reviews the file.
 * Bundled (Cloudflare Workers have no file system); dynamically imported and parsed once per isolate, on
 * first use, so isolates that never render an anime page never pay this file's ~2.2MB parse cost (a
 * top-level `import` would have been evaluated for every isolate regardless of route).
 */
type Entry = { summary: string; sources: string[]; confidence: "high" | "medium"; notes?: string };
type Data = { checked: string | null; reviewed: string | null; anime: Record<string, Entry> };
let cached: Data | null = null;

async function load(): Promise<Data> {
  if (cached) return cached;
  const data = (await import("@/data/summaries.json")).default;
  cached = data as unknown as Data;
  return cached;
}

export const summariesChecked = async (): Promise<string | null> => (await load()).checked;
export const summariesReviewed = async (): Promise<string | null> => (await load()).reviewed;
export const summaryFor = async (slug: string): Promise<Entry | null> => (await load()).anime[slug] ?? null;
