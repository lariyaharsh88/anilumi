/**
 * Copy check: compares our drafted summaries (data/summaries.json) and character notes and deep profiles
 * (data/character-notes.json, data/character-deep.json) with the sources' own text, and lists every run of six or more
 * words they share. Sources compared: Kitsu's synopsis or character description, and AniList's description (AniList's
 * anime descriptions are mostly MyAnimeList's own synopsis). Wikipedia and the fan wikis are not compared.
 *
 *   npx tsx scripts/check-copy-overlap.mts                  # everything (about an hour: AniList rate limits)
 *   npx tsx scripts/check-copy-overlap.mts --only-flagged   # just what the last run flagged, after fixing it
 *
 * Runs that are only a name or title (lib/overlap.ts isName) don't count: those can't be said another way.
 *
 * /how-we-check reports the result. Fix what it flags, then run it again.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { sharedRuns } from "../lib/overlap";

const N = 6;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UA = "AniLumi copy check (+https://anilumi.in)";
const read = <T,>(p: string) => JSON.parse(readFileSync(p, "utf8")) as T;
type Flag = { slug: string; source: string; runs: string[] };
type Part = { compared: number; withSource: number; flagged: Flag[] };
const ONLY_FLAGGED = process.argv.includes("--only-flagged");

async function getJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (res?.ok) return (await res.json()) as T;
    // AniList answers 404 when one aliased lookup finds nothing, with the others' data in the same body.
    if (res?.status === 404 && /anilist/.test(url)) { const j = (await res.json().catch(() => null)) as { data?: unknown } | null; if (j?.data) return j as T; }
    const wait = res?.status === 429 ? (Number(res.headers.get("retry-after")) || 30) * 1000 : 4000 * (i + 1);
    console.warn(`${new URL(url).host} ${res ? `HTTP ${res.status}` : "network error"}, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`${url} kept failing`);
}

/** Kitsu text by slug, 20 a request. kind "anime" → synopsis, "characters" → description. */
async function kitsu(kind: "anime" | "characters", slugs: string[]): Promise<Map<string, string>> {
  const field = kind === "anime" ? "synopsis" : "description";
  const out = new Map<string, string>();
  for (let i = 0; i < slugs.length; i += 20) {
    const part = slugs.slice(i, i + 20);
    const url = `https://kitsu.io/api/edge/${kind}?filter[slug]=${part.map(encodeURIComponent).join(",")}&fields[${kind}]=slug,${field}&page[limit]=20`;
    const j = await getJson<{ data: { attributes: Record<string, string | null> }[] }>(url, { headers: { Accept: "application/vnd.api+json" } });
    for (const d of j.data) if (d.attributes.slug && d.attributes[field]) out.set(d.attributes.slug, d.attributes[field]!);
    process.stdout.write(`\rKitsu ${kind}: ${Math.min(i + 20, slugs.length)}/${slugs.length}`);
    await sleep(400);
  }
  process.stdout.write("\n");
  return out;
}

/** AniList descriptions, 25 aliased lookups a request. `by` "idMal" for anime by MyAnimeList id, "id" for characters. */
async function anilist(kind: "Media" | "Character", by: "idMal" | "id", ids: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 25) {
    const part = uniq.slice(i, i + 25);
    const body = part.map((id, k) => `a${k}: ${kind}(${by}: ${id}${kind === "Media" ? ", type: ANIME" : ""}) { description(asHtml: false) }`).join("\n");
    const j = await getJson<{ data: Record<string, { description: string | null } | null> }>("https://graphql.anilist.co", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: `{ ${body} }` }),
    }).catch(() => ({ data: {} as Record<string, { description: string | null } | null> }));
    part.forEach((id, k) => { const d = j.data?.[`a${k}`]?.description; if (d) out.set(id, d); });
    process.stdout.write(`\rAniList ${kind}: ${Math.min(i + 25, uniq.length)}/${uniq.length}`);
    await sleep(2500);
  }
  process.stdout.write("\n");
  return out;
}

/** Every string we wrote in an entry, except links and names. */
const ownText = (x: unknown, skip = new Set(["sources", "name", "confidence", "source"])): string =>
  typeof x === "string" ? x : Array.isArray(x) ? x.map((v) => ownText(v, skip)).join(" ") :
  x && typeof x === "object" ? Object.entries(x).filter(([k]) => !skip.has(k)).map(([, v]) => ownText(v, skip)).join(" ") : "";

const idIn = (sources: string[] = [], re: RegExp) => { for (const s of sources) { const m = s.match(re); if (m) return Number(m[1]); } return null; };


async function main() {
  const S = read<{ anime: Record<string, { summary: string; sources?: string[] }> }>("data/summaries.json").anime;
  const C = read<{ characters: Record<string, { sources?: string[] }> }>("data/character-notes.json").characters;
  const D = read<{ characters: Record<string, { sources?: string[] }> }>("data/character-deep.json").characters;

  type Prev = { summaries: Part; characters: Part };
  const prev = ONLY_FLAGGED ? read<Prev>("data/overlap-check.json") : null;
  const aSlugs = prev ? [...new Set(prev.summaries.flagged.map((f) => f.slug))].filter((s) => s in S) : Object.keys(S);
  const malOf = new Map(aSlugs.map((s) => [s, idIn(S[s].sources, /myanimelist\.net\/anime\/(\d+)/)] as const));
  const kA = await kitsu("anime", aSlugs);
  const alA = await anilist("Media", "idMal", [...malOf.values()].filter((x): x is number => x !== null));

  const cSlugs = prev ? [...new Set(prev.characters.flagged.map((f) => f.slug))] : [...new Set([...Object.keys(C), ...Object.keys(D)])];
  const alOf = new Map(cSlugs.map((s) => [s, idIn([...(C[s]?.sources ?? []), ...(D[s]?.sources ?? [])], /anilist\.co\/character\/(\d+)/)] as const));
  const kC = await kitsu("characters", cSlugs);
  const alC = await anilist("Character", "id", [...alOf.values()].filter((x): x is number => x !== null));

  const check = (ours: string, sources: [string, string | undefined][], slug: string, part: Part) => {
    part.compared++;
    if (sources.some(([, t]) => t)) part.withSource++;
    for (const [name, t] of sources) {
      if (!t) continue;
      const r = sharedRuns(ours, t, N, { names: false });
      if (r.length) part.flagged.push({ slug, source: name, runs: r });
    }
  };

  const summaries: Part = { compared: 0, withSource: 0, flagged: [] };
  for (const s of aSlugs) {
    const mal = malOf.get(s);
    check(S[s].summary, [["Kitsu", kA.get(s)], ["AniList", mal ? alA.get(mal) : undefined]], s, summaries);
  }
  const characters: Part = { compared: 0, withSource: 0, flagged: [] };
  for (const s of cSlugs) {
    const al = alOf.get(s);
    check(`${ownText(C[s] ?? {})} ${ownText(D[s] ?? {})}`, [["Kitsu", kC.get(s)], ["AniList", al ? alC.get(al) : undefined]], s, characters);
  }

  // A re-check covers only last run's flagged entries: keep its totals, swap in the new flags.
  if (prev) { summaries.compared = prev.summaries.compared; summaries.withSource = prev.summaries.withSource; characters.compared = prev.characters.compared; characters.withSource = prev.characters.withSource; }
  const out = { checked: new Date().toISOString().slice(0, 10), words: N, sources: ["Kitsu", "AniList"], namesIgnored: true, summaries, characters };
  writeFileSync("data/overlap-check.json", `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Summaries: ${summaries.withSource}/${summaries.compared} had a source text, ${summaries.flagged.length} flagged.`);
  console.log(`Characters: ${characters.withSource}/${characters.compared} had a source text, ${characters.flagged.length} flagged.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
