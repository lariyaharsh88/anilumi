/**
 * Copy check for our own drafted text (summaries, character notes): does it share a run of N words with a source's own
 * synopsis or biography? Used by scripts/check-copy-overlap.mts; the result is data/overlap-check.json, which
 * /how-we-check reports. Pure.
 */

/**
 * Words as written, with markup, spoiler tags, punctuation and "(Source: …)" credits removed. `cap`: the word starts
 * with a capital or a digit, or belongs to a hyphenated word that does ("Kiss-shot", "Heart-under-blade").
 */
export function tokensWithCase(text: string): { w: string; cap: boolean }[] {
  const out: { w: string; cap: boolean }[] = [];
  const clean = text
    .replace(/<[^>]+>/g, " ")
    .replace(/~!|!~/g, " ")
    .replace(/\((source|written by)[^)]*\)|\[(source|written by)[^\]]*\]/gi, " ")
    .replace(/[’']/g, "");
  for (const chunk of clean.split(/[^\p{L}\p{N}-]+/u)) {
    const parts = chunk.split("-").filter(Boolean);
    if (!parts.length) continue;
    const cap = /^[\p{Lu}\p{N}]/u.test(parts[0]);
    for (const w of parts) out.push({ w, cap: cap || /^[\p{Lu}\p{N}]/u.test(w) });
  }
  return out;
}

/** Lower-case words, with markup, spoiler tags, punctuation and "(Source: …)" credits removed. */
export const words = (text: string): string[] => tokensWithCase(text).map((t) => t.w.toLowerCase());

// Small words a name or title can contain ("Rats in the House of the Dead", "That Time I Got Reincarnated as a Slime").
const LINK = new Set(["of", "the", "and", "in", "under", "a", "an", "to", "at", "on", "for", "as", "vs", "x", "no", "wa", "ga", "wo", "ni", "de", "from", "with"]);
/** A run that is only (part of) a name or title as we wrote it: every word capitalised bar small linking words, two or more capitalised. */
export const isName = (ts: { w: string; cap: boolean }[]) => ts.every((t) => t.cap || LINK.has(t.w.toLowerCase())) && ts.filter((t) => t.cap).length >= 2;

/** Every run of n consecutive words, joined by spaces. */
export function runs(ws: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= ws.length; i++) out.add(ws.slice(i, i + n).join(" "));
  return out;
}

/**
 * The runs of n words that `ours` shares with `source`, overlapping runs merged, in our order. Empty: no overlap.
 * With `names` false, a run that is only a name or title (isName: "Kiss-shot Acerola-orion Heart-under-blade",
 * "The Saga of Tanya the Evil") doesn't count: those can't be said another way.
 */
export function sharedRuns(ours: string, source: string, n = 6, { names = true }: { names?: boolean } = {}): string[] {
  const src = runs(words(source), n);
  if (!src.size) return [];
  const raw = tokensWithCase(ours);
  const ws = raw.map((t) => t.w.toLowerCase());
  const out: string[] = [];
  let start = -1, end = -1;
  for (let i = 0; i + n <= ws.length; i++) {
    if (!src.has(ws.slice(i, i + n).join(" "))) continue;
    if (!names && isName(raw.slice(i, i + n))) continue;
    if (start >= 0 && i <= end) { end = i + n; continue; }
    if (start >= 0) out.push(ws.slice(start, end).join(" "));
    start = i; end = i + n;
  }
  if (start >= 0) out.push(ws.slice(start, end).join(" "));
  return out;
}
