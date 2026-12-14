/**
 * Which templated pages ask Google to index them. Thin or near-duplicate pages (old episode recaps, minor
 * characters) stay on the site for visitors and keep passing links ("noindex, follow"), but stay out of the
 * index and the sitemap, so the site isn't judged by its weakest pages. Pages Search Console still shows
 * (data/warm-priority.json) always stay indexed. Pure.
 *
 * 15 Nov 2026: Google showed the site ~15,000 times a day 28–31 Oct, then dropped it to ~20 a day from 1 Nov and left
 * 2,297 crawled pages unindexed, mostly templated sub-pages (character, episode list, next season, cast, how long).
 * The bars below were raised so the index is the few hundred pages with something of our own; `shown` is now pages
 * Google still shows after the drop, not every page it tried during the first week.
 */
import { editorPicks, editorPickSlugs } from "./similarpicks";
import characterDemand from "@/data/character-demand.json";
import priority from "@/data/warm-priority.json";
import bingShown from "@/data/bing-shown.json";
import franchiseData from "@/data/franchises.json";
import { WATCH_ORDER_OVERRIDES } from "@/data/watch-orders";
import { snapshotCore } from "./wosnap";
import notes from "@/data/character-notes.json";
import vaNotes from "@/data/va-notes.json";
import { dubBySlug, dubSlugs, hindiDubPath, topHindiDub } from "./hindidub";
import { allStreams, streamsBySlug } from "./streams";
import { pruned } from "./prune";

/** Aired episodes of an airing show that stay indexed, counting back from the latest: just the newest. Older
 * episode pages are the shared synopsis plus a date, which every database has. */
export const INDEXED_AIRED_EPISODES = 1;
/** A franchise watch order is indexed with an editor guide or at least this many parts ("watch A, then B" is thin). */
export const INDEXED_MIN_PARTS = 3;
/** Upcoming episodes stay indexed this far ahead ("episode 8 release date" is searched a week or two out). */
export const INDEXED_DAYS_AHEAD = 14;

/** True when an upcoming air time is close enough for its episode page to be indexed. */
export const airsSoon = (airIso: string | null, now = Date.now()) => Boolean(airIso) && new Date(airIso!).getTime() - now < INDEXED_DAYS_AHEAD * 86400_000;

const NOINDEX = { index: false, follow: true } as const;
/**
 * The robots rules for an indexed page: the root layout's own, repeated on every indexed page. A page that set
 * `robots: undefined` dropped the layout's tag altogether (Next.js replaces the key, it doesn't merge), so most
 * indexed pages went out without max-image-preview:large, which Google needs for large images in Discover.
 */
export const INDEX = { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } } as const;

// `shown`: pages with impressions in the latest Search Console export. `paths` is the warm-up order, which also
// lists pages Google is re-checking; older files have only `paths`.
// Plus pages Bing shows (data/bing-shown.json, from its Page Traffic export): Bing flags them as "important pages
// missing in sitemaps" when the Google-based rules leave them noindexed.
let shownCache: string[] | null = null;
const shownList = () =>
  (shownCache ??= [...new Set([...((priority as { paths: string[]; shown?: string[] }).shown ?? (priority as { paths: string[] }).paths), ...(bingShown as { paths: string[] }).paths])]);
let shown: Set<string> | null = null;
/** Pages Google already shows in search (Search Console export). */
export const searchShown = (path: string) => (shown ??= new Set(shownList())).has(path);
export const searchShownPaths = (prefix: string) => shownList().filter((p) => p.startsWith(prefix));

/**
 * Comparison pages people search by name, indexed and in the sitemap although robots.txt keeps the rest of /compare/
 * closed (scrapers walked every pair). Bing keyword research, 21 Nov 2026: "naruto vs bleach" 29K impressions a year
 * and "bleach vs naruto" 18K, both rising. Each needs an `Allow:` line in public/robots.txt.
 */
export const SEARCHED_COMPARES = ["/compare/bleach-vs-naruto"];

/** Characters with verified notes (data/character-notes.json): role, debut, arcs, family. */
export const notedCharacters = () => Object.keys((notes as { characters: Record<string, unknown> }).characters);
/**
 * Characters people search by height, age or birthday (data/character-demand.json: Keyword Planner, India + US,
 * at least `min` searches a month combined; "gojo height" alone is 5.4K in India, answered today by spam pages with
 * conflicting numbers). Their pages lead with those facts and rank the cast by height.
 */
export const demandCharacters = (): string[] => (characterDemand as { chars: { k: string }[] }).chars.map((c) => c.k);
/**
 * Every indexed character page: verified notes, searched facts, or already in search. The sitemap lists exactly
 * these and the /characters hub links every one, so none is an orphan Google finds only through the sitemap
 * ("Referring page: None detected" on Luffy's page, Nov 2026).
 */
export const indexedCharacterSlugs = (): string[] => [...new Set([...searchedCharacters(), ...searchShownPaths("/character/").map((p) => p.slice("/character/".length))])];
/**
 * 29 Nov 2026 cut: 466 indexed character pages brought 245 views in 28 days (0.8% of the site, best page 13), and
 * with the 364 birthday-date pages made up 30% of the sitemap for under 2% of views. Bing dropped the site to its
 * homepage on 26 Nov, after the 21-25 Nov burst re-dated all of them. Only characters people search at least
 * CHARACTER_DEMAND_MIN times a month (height + age + birthday) or that search already shows stay indexed; notes alone
 * no longer index a page (the pages stay up for visitors, noindex, follow).
 */
export const CHARACTER_DEMAND_MIN = 2000;
const demandVolume = new Map((characterDemand as { chars: { k: string; h?: number; a?: number; b?: number }[] }).chars.map((c) => [c.k, (c.h ?? 0) + (c.a ?? 0) + (c.b ?? 0)]));
export const searchedCharacters = (): string[] => [...demandVolume].filter(([, v]) => v >= CHARACTER_DEMAND_MIN).map(([k]) => k);
let demanded: Set<string> | null = null;
/**
 * A character page is indexed when it has verified notes, people search its facts (demandCharacters), or search
 * already shows it. Pages with only the shared AniList facts and a quoted bio that nobody searches for stay for
 * visitors, noindexed.
 */
export function characterIndexed(slug: string): boolean {
  demanded ??= new Set(searchedCharacters());
  if (pruned(`/character/${slug}`)) return false;
  return demanded.has(slug) || searchShown(`/character/${slug}`);
}

/** Voice actors: the most-favourited (people search them by name) and any search already shows. */
export const INDEXED_VOICE_ACTORS = 20;
/** Voice actors with verified notes (data/va-notes.json): debut, awards, agency, signature roles. */
const vaNoted = new Set(Object.keys((vaNotes as { people: Record<string, unknown> }).people));
export const voiceActorIndexed = (path: string, rank: number | null) =>
  !pruned(path) && ((rank !== null && rank < INDEXED_VOICE_ACTORS) || searchShown(path) || vaNoted.has(path.match(/\/voice-actor\/(\d+)/)?.[1] ?? ""));

/** Genre lists: the main genres, plus any other search already shows. Pagination and sorts are never indexed. */
export const genreIndexed = (slug: string, main: boolean) => !pruned(`/genre/${slug}`) && (main || searchShown(`/genre/${slug}`));

/** "Best anime of <year>": the last ten years, plus older years search already shows. */
export const bestYearIndexed = (year: number, now = new Date()) => year > now.getFullYear() - 10 || searchShown(`/best/${year}`);

/** Genre trend charts: only where search already shows them (the /trends hub stays). */
export const trendIndexed = (genre: string) => searchShown(`/trends/${genre}`);

/** The next episode, episodes airing within two weeks and the latest aired ones of an airing show; older recaps
 * are mostly the shared synopsis, and pages weeks ahead (or with no date) are only a placeholder. */
export function episodeIndexed(e: { path: string; n: number; upcoming: boolean; next: boolean; airIso: string | null; airing: boolean; lastAired: number }): boolean {
  return (e.upcoming && (e.next || airsSoon(e.airIso))) || (!e.upcoming && e.airing && e.n > e.lastAired - INDEXED_AIRED_EPISODES) || searchShown(e.path);
}

let parts: Map<string, number> | null = null;
/** Entries in a franchise (data/franchises.json), when known. */
export const franchiseParts = (slug: string) => (parts ??= new Map((franchiseData as { franchises: { s: string; n: number }[] }).franchises.map((f) => [f.s, f.n]))).get(slug);

/**
 * A watch order is worth indexing with an editor guide, or with at least INDEXED_MIN_PARTS entries of which two are
 * core (seasons or canon films): one season plus recaps and OVAs leaves nothing to order.
 */
/**
 * Searched by name ("pokemon watch order" 1.3K a month, Google India, Nov 2026) and indexed by its own page, but the
 * monthly snapshot counts one core part (the films are missing), so the sitemap left it out.
 */
const WATCH_ORDERS_SEARCHED = new Set(["pokemon"]);
export function watchOrderIndexed(slug: string, liveParts: number, liveCore?: number): boolean {
  if (pruned(`/watch-order/${slug}`)) return false;
  if (slug in WATCH_ORDER_OVERRIDES || WATCH_ORDERS_SEARCHED.has(slug) || searchShown(`/watch-order/${slug}`)) return true;
  // Without an editor guide the list is Kitsu's links: worth a search result only when there's a real order to
  // explain (three or more core seasons and films). "Watch season 1, then season 2" is thin.
  const core = liveCore ?? snapshotCore(slug);
  return (franchiseParts(slug) ?? liveParts) >= INDEXED_MIN_PARTS && (core === undefined || core >= 3);
}

/** "Anime like X" lists are generated, so only the ones search already shows are listed and indexed. */
/**
 * "Anime like X" searched by name, kept indexed whatever Search Console shows since the 1 Nov drop. Google India,
 * Nov 2026 ("anime like" / "anime similar to"): Solo Leveling 8.1K, Death Note 2.9K + 2.9K, Demon Slayer 2.4K +
 * 320, Black Clover 1.6K, Naruto 1K, Naruto Shippuden 1K, Attack on Titan 1K, Your Name 880 + 480, Spy x Family
 * 880, One Piece 590, Jujutsu Kaisen 590 + 480, Haikyuu 480, Tokyo Ghoul 320.
 */
const SIMILAR_SEARCHED = ["solo-leveling", "death-note", "kimetsu-no-yaiba", "black-clover-tv", "naruto", "naruto-shippuden", "attack-on-titan", "kimi-no-na-wa", "spy-x-family", "one-piece", "jujutsu-kaisen", "haikyuu", "tokyo-ghoul"];
export const similarSlugs = () => [...new Set([...SIMILAR_SEARCHED, ...editorPickSlugs(), ...searchShownPaths("/similar/").map((p) => p.slice("/similar/".length))])];
/** Also every hand-picked list (lib/similarpicks.ts): written reasons, not just shared tags. */
export const similarIndexed = (slug: string) => !pruned(`/similar/${slug}`) && (SIMILAR_SEARCHED.includes(slug) || Boolean(editorPicks(slug)) || searchShown(`/similar/${slug}`));
/** A per-anime Hindi dub page: the most-watched dubs (lib/hindidub.ts), plus any Google already shows. */
export const hindiDubIndexed = (slug: string) => topHindiDub(slug) || searchShown(hindiDubPath(slug));

/**
 * Character lists people search as "<show> characters", with the name they search by (Keyword Planner, US, Nov 2026,
 * a month; India is 15-25% of that; Bing keyword research 25 Nov: "demon slayer characters" 23K impressions, the
 * top English query for the show, "haikyuu characters" 5.6K, "attack on titan characters" 5.5K). Each has at least
 * 3 characters with verified notes for its main-characters section (tests/indexing.test.ts).
 */
export const SEARCHED_CHARACTER_TABLES: Record<string, { name: string; searches: number }> = {
  "kimetsu-no-yaiba": { name: "Demon Slayer", searches: 246000 },
  "jujutsu-kaisen": { name: "Jujutsu Kaisen", searches: 246000 }, // "jjk characters"; "jujutsu kaisen characters" 90.5K
  "boku-no-hero-academia": { name: "My Hero Academia", searches: 201000 },
  "one-piece": { name: "One Piece", searches: 165000 },
  naruto: { name: "Naruto", searches: 135000 },
  bleach: { name: "Bleach", searches: 90500 },
  "death-note": { name: "Death Note", searches: 74000 },
  "attack-on-titan": { name: "Attack on Titan", searches: 60500 },
  "chainsaw-man": { name: "Chainsaw Man", searches: 60500 },
  "hunter-x-hunter-2011": { name: "Hunter x Hunter", searches: 60500 },
  haikyuu: { name: "Haikyuu!!", searches: 40500 },
  "black-clover-tv": { name: "Black Clover", searches: 33100 },
  "blue-lock": { name: "Blue Lock", searches: 74000 },
  "sousou-no-frieren": { name: "Frieren", searches: 27100 },
  "solo-leveling": { name: "Solo Leveling", searches: 22200 },
  "spy-x-family": { name: "Spy x Family", searches: 8100 },
  pokemon: { name: "Pokémon", searches: 1500 }, // Bing keyword research, 25 Nov 2026: "pokemon characters" 18K impressions a year
};

/** Character tables repeat what the character pages say: indexed where people search the show's characters or
 *  search already shows them. */
export const characterTableIndexed = (slug: string) => !pruned(`/anime/${slug}/characters`) && (slug in SEARCHED_CHARACTER_TABLES || searchShown(`/anime/${slug}/characters`));

/** "Next season" pages: indexed only with an answer (a sequel announced, dated, airing or out, or official news);
 *  "not announced" pages were thin and Google left them unindexed (15 Nov audit). */
export const nextSeasonIndexed = (hasNews: boolean, slug?: string) => hasNews && !(slug && pruned(`/anime/${slug}/next-season`));

/**
 * Episode lists: titles and dates any database has (Google dropped most). Indexed only with our own filler list;
 * an airing show's latest episodes are on its anime page, and its short list was thin (15 Nov audit). Page 1 only.
 */
/** Page 1 of a curated (filler-marked) list, or one Bing or Google already shows (data/bing-shown.json: Bing flagged
 *  three noindexed episode lists it was showing as "important pages", 28 Nov 2026). */
export const episodeListIndexed = (o: { airing: boolean; curated: boolean; page: number; slug?: string }) =>
  o.page === 1 && (o.slug ? searchShown(`/anime/${o.slug}/episodes`) && !pruned(`/anime/${o.slug}/episodes`) : false);

/**
 * 15 Nov audit: cast pages (the character pages' voice credits again) and "how long to watch" (Google answers it
 * itself: 4,517 impressions, 4 clicks) are never indexed; their answers belong on the anime page.
 */
export const castIndexed = () => false;
export const howLongIndexed = () => false;

/** Parents' guides are built from viewer tags for any title, so they're indexed only where a platform publishes an
 *  official rating (the part no tag list can give). */
export const parentsGuideIndexed = (official: boolean) => official;

/** `robots` metadata for a page: undefined (indexable) or noindex, follow. */
export const robotsFor = (indexed: boolean) => (indexed ? INDEX : NOINDEX);

/** `robots` for a page type that is otherwise always indexed: noindex once the prune list (lib/prune.ts) names it,
 *  so the tag agrees with the sitemap, which already leaves pruned paths out. */
export const robotsUnlessPruned = (path: string) => robotsFor(!pruned(path));

/**
 * Anime pages: Kitsu lists ~20,000 titles, most with nothing beyond the shared database text. Indexed: titles with at
 * least ANIME_MIN_MEMBERS followers (about the top 200; was 3,000, about the top 3,500), airing shows with at least
 * AIRING_MIN_MEMBERS (about the top 150 of ~450; the rest are long-running shorts with a handful of followers),
 * announced titles with at least UPCOMING_MIN_MEMBERS (Kitsu lists ~100 announced; many have 0-20 followers and a
 * page with nothing but a title, which Bing flagged as missing from the sitemap, Nov 2026), anything with our own
 * content (hasOwnContent) and anything search still shows. The sitemap lists every one of them
 * (lib/sitemap-entries.ts). The rest stay reachable for visitors.
 */
export const ANIME_MIN_MEMBERS = 60_000;
export const AIRING_MIN_MEMBERS = 100;
export const UPCOMING_MIN_MEMBERS = 20;
/** Titles under the member floor that people search by name (Keyword Planner, Nov 2026, a month, US / India; Bing
 *  flagged them as important but noindexed): Dragon Ball Kai 40.5K / 6.6K, Bofuri 9.9K / 1.9K, Nande Koko ni Sensei
 *  ga!? 8.1K / 1.9K, Pokémon Ranger and the Temple of the Sea 2.9K / 1K; and sequel seasons whose own following is smaller than the first
 * season's (Bing flagged them as important noindexed pages, 26 Nov): Pokémon Sun & Moon 9.9K, Dandadan season 2 5.4K,
 * Goblin Slayer season 2 1.3K (US). Listed in the sitemap too. */
export const SEARCHED_ANIME = ["dragon-ball-kai", "itai-no-wa-lya-nano-de-bougyoryoku-ni-kyokufuri-shitai-to-omoimasu", "nande-koko-ni-sensei-ga", "pokemon-advanced-generation-pokemon-ranger-to-umi-no-ouji-manaphy", "pokemon-sun-moon", "dandadan-2", "goblin-slayer-2nd-season",
  // Bing "important pages with noindex" (14 Dec 2026): films and sequel seasons followed less than the main series.
  // Searches a month, India / US: Demon Slayer Infinity Castle 246K / 201K, Chainsaw Man Reze Arc 4.4K / 14.8K,
  // No Game No Life Zero 480 / 2.4K; Solo Leveling ReAwakening and Tokyo Revengers Seiya Kessen-hen (Bing-flagged).
  "Kimetsu-no-Yaiba-Mugenjou-hen", "Chainsaw-Man--The-Movie-Reze-Arc", "no-game-no-life-zero", "ore-dake-level-up-na-ken-reawakening", "tokyo-revengers-seiya-kessen-hen"];
export const animeIndexed = (a: { slug: string; userCount: number; status: string }, ownContent: boolean) =>
  !pruned(`/anime/${a.slug}`) && (a.userCount >= ANIME_MIN_MEMBERS || (a.status === "current" && a.userCount >= AIRING_MIN_MEMBERS) || (a.status === "upcoming" && a.userCount >= UPCOMING_MIN_MEMBERS) || ownContent || SEARCHED_ANIME.includes(a.slug) || searchShown(`/anime/${a.slug}`));

/** Our own research on this exact title (where-to-watch, Hindi dub, hand-checked watch order). Not inherited from the
 *  franchise: that made ~1,600 entries indexable (every OVA of a researched series), more than the sitemap can list. */
export const hasOwnContent = (slug: string) => Boolean(streamsBySlug(slug) || dubBySlug(slug) || WATCH_ORDER_OVERRIDES[slug]);
export const ownContentSlugs = () => [...new Set([...allStreams().map((e) => e.s), ...dubSlugs(), ...Object.keys(WATCH_ORDER_OVERRIDES)])].filter(hasOwnContent);

/**
 * Studio pages worth indexing: the major studios people search by name ("mappa anime list"). Every Kitsu producer has
 * a page, so the long tail (and Kitsu's duplicate entries: "pierrot" 16 titles next to "studio-pierrot" 232) was
 * hundreds of thin, near-identical lists, none in the sitemap (Nov 2026 audit). The main entry of each studio only;
 * Studio Ghibli has its own page (/studio-ghibli). Pure.
 */
export const INDEXED_STUDIOS = [
  "mappa", "ufotable", "kyoto-animation", "wit-studio", "bones", "madhouse", "toei-animation", "a-1-pictures", "production-i-g",
  "sunrise", "trigger", "cloverworks", "studio-pierrot", "shaft", "j-c-staff", "david-production", "white-fox", "doga-kobo", "lerche",
  "silver-link", "kinema-citrus", "science-saru", "studio-deen", "tms-entertainment", "olm", "p-a-works", "comix-wave-films", "8bit",
  "brains-base", "lidenfilms", "studio-bind", "cygames-pictures", "sunrise-beyond",
];
export const studioIndexed = (slug: string) => INDEXED_STUDIOS.includes(slug) && !pruned(`/studio/${slug}`);

