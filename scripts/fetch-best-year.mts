/**
 * Builds data/best-<year>.json for /best-anime-<year>: every anime that started in that year (TV, ONA, films) with an
 * AniList average score from at least MIN_POP members, mapped to its Kitsu slug for the anime page link. The page
 * ranks them (lib/bestyear.ts). Re-run in early January for the final standings; by hand:
 *   npx tsx scripts/fetch-best-year.mts 2026
 */
import { writeFileSync } from "node:fs";

const YEAR = Number(process.argv[2] || new Date().getFullYear());
const MIN_POP = 5000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Media = {
  id: number; title: { romaji: string; english: string | null }; format: string; episodes: number | null; duration: number | null; status: string;
  season: string | null; seasonYear: number | null; startDate: { year: number | null; month: number | null }; averageScore: number | null; popularity: number;
  genres: string[]; isAdult: boolean; countryOfOrigin: string; coverImage: { medium: string | null } | null;
  studios: { nodes: { name: string }[] };
  tags: { name: string; rank: number; isMediaSpoiler: boolean; isAdult: boolean; category: string }[];
  relations: { edges: { relationType: string; node: { type: string } }[] };
};
const QUERY = `query($p:Int){Page(page:$p,perPage:50){pageInfo{hasNextPage} media(type:ANIME,sort:POPULARITY_DESC,startDate_greater:${YEAR - 1}1231,startDate_lesser:${YEAR + 1}0101,popularity_greater:${MIN_POP},format_in:[TV,MOVIE,ONA],isAdult:false){id title{romaji english} format episodes duration status season seasonYear startDate{year month} averageScore popularity genres isAdult countryOfOrigin coverImage{medium} studios(isMain:true){nodes{name}} tags{name rank isMediaSpoiler isAdult category} relations{edges{relationType node{type}}}}}}`;

async function page(p: number): Promise<{ media: Media[]; more: boolean }> {
  for (let i = 0; i < 6; i++) {
    const res = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: QUERY, variables: { p } }), signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (res?.ok) { const j = (await res.json()) as { data: { Page: { pageInfo: { hasNextPage: boolean }; media: Media[] } } }; return { media: j.data.Page.media, more: j.data.Page.pageInfo.hasNextPage }; }
    const wait = res?.status === 429 ? (Number(res.headers.get("retry-after")) || 30) * 1000 : 5000 * (i + 1);
    console.warn(`page ${p}: ${res ? `HTTP ${res.status}` : "network error"}, retrying in ${wait / 1000}s`);
    await sleep(wait);
  }
  throw new Error(`AniList kept failing on page ${p}`);
}

const all: Media[] = [];
for (let p = 1; p <= 10; p++) {
  const { media, more } = await page(p);
  all.push(...media);
  process.stdout.write(`anilist page ${p}: ${all.length}  \r`);
  if (!more) break;
  await sleep(2500);
}

const VAGUE = new Set(["Male Protagonist", "Female Protagonist", "Primarily Male Cast", "Primarily Female Cast", "Primarily Adult Cast", "Primarily Teen Cast", "Primarily Child Cast", "Ensemble Cast", "Episodic", "Heterosexual"]);
// Shorts (under 12 minutes an episode), music videos and unscored titles out; ecchi stays out of a "best" list.
const rated = all.filter((m) => m.averageScore && !m.isAdult && !m.genres.includes("Ecchi") && (m.format === "MOVIE" || (m.duration ?? 24) >= 12));

const kitsu = new Map<number, string>();
for (let i = 0; i < rated.length; i += 20) {
  const ids = rated.slice(i, i + 20).map((m) => m.id);
  const url = `https://kitsu.io/api/edge/mappings?filter[externalSite]=anilist/anime&filter[externalId]=${ids.join(",")}&include=item&page[limit]=20&fields[mappings]=externalId,item&fields[anime]=slug,nsfw,ageRating`;
  const res = await fetch(url, { headers: { Accept: "application/vnd.api+json" } }).catch(() => null);
  if (res?.ok) {
    const j = (await res.json()) as { data: { attributes: { externalId: string }; relationships: { item: { data: { id: string; type: string } | null } } }[]; included?: { id: string; type: string; attributes: { slug: string; nsfw: boolean; ageRating: string | null } }[] };
    const inc = new Map((j.included || []).filter((x) => x.type === "anime").map((x) => [x.id, x.attributes]));
    for (const m of j.data) {
      const a = m.relationships.item.data ? inc.get(m.relationships.item.data.id) : undefined;
      if (a && !a.nsfw && a.ageRating !== "R18") kitsu.set(Number(m.attributes.externalId), a.slug);
    }
  }
  process.stdout.write(`kitsu mappings ${i + ids.length}/${rated.length}  \r`);
  await sleep(300);
}

// A sequel: anything with an anime prequel or parent story (new seasons, sequel films).
const SEQUEL = new Set(["PREQUEL", "PARENT"]);
const titles = rated.map((m) => ({
  id: m.id, k: kitsu.get(m.id) ?? null, t: m.title.english || m.title.romaji, r: m.title.english && m.title.english !== m.title.romaji ? m.title.romaji : null,
  f: m.format, e: m.episodes, st: m.status, se: m.season, m: m.startDate.month, s: m.averageScore!, p: m.popularity, g: m.genres, c: m.countryOfOrigin,
  i: m.coverImage?.medium ?? null, studio: m.studios.nodes[0]?.name ?? null,
  sq: m.relations.edges.some((e) => e.node.type === "ANIME" && SEQUEL.has(e.relationType)),
  tags: m.tags.filter((t) => !t.isMediaSpoiler && !t.isAdult && t.rank >= 70 && t.category !== "Demographic" && !VAGUE.has(t.name)).slice(0, 3).map((t) => t.name),
}));
writeFileSync(new URL(`../data/best-${YEAR}.json`, import.meta.url), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), year: YEAR, minPopularity: MIN_POP, titles }, null, 0) + "\n");
console.log(`\n${titles.length} rated titles from ${YEAR} (${titles.filter((t) => t.k).length} with a Kitsu page) of ${all.length} fetched`);
