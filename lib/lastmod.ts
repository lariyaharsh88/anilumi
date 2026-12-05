/**
 * Honest <lastmod> dates for the sitemap. Google uses lastmod only when it's consistently accurate, and every URL
 * claiming "changed today" taught it to ignore ours. Pages whose content really changes daily (schedule, airing
 * shows, upcoming episodes, current season, top lists) use today; the rest use when their data last changed:
 * the monthly snapshots' generated dates, guides' checked dates, or the start of the week for weekly pages, never
 * older than SITE_UPDATED. Server-only (imports the data files).
 * These 22 files are otherwise bundled (and most already parsed elsewhere) just for its own module, but this
 * file alone used to statically import all of them just to read one `.generated`/`.checked` string out of
 * each — the single biggest contributor to every isolate's baseline memory, since the sitemap is only one route.
 * Dynamically imported and cached per isolate, on first actual use (building the sitemap). The in-flight
 * promise itself is cached (not just its resolved value), so concurrent callers on the same isolate share one
 * parse instead of each redundantly re-parsing (that duplication, compounding under load, is what caused a
 * CPU-time-limit incident the first time this was tried — 5 Dec 2026). A rejected load clears the cache so a
 * later request can retry instead of being stuck forever.
 */
type DateFile = { generated?: string; checked?: string | null };
const g = (d: unknown) => (d as DateFile) ?? {};

let pending: Promise<DataDates> | null = null;

/** The `.generated`/`.checked` date out of each snapshot/guide data file, loaded (and parsed) only on first use. */
export function dataDates(): Promise<DataDates> {
  if (!pending) {
    pending = (async () => {
      const [aliases, animeAl, arcs, birthdays, casts, characters, franchises, dubs, dubSchedule, streams, manga, seriesChars, themes, vas, woSnap, summaries, charNotes, vaNotes, charLines, sequelNews, seasonDubs, regionalDubs, hindiVoices] = await Promise.all([
        import("@/data/aliases.json"), import("@/data/anime-al.json"), import("@/data/arcs.json"), import("@/data/birthdays.json"),
        import("@/data/casts.json"), import("@/data/characters.json"), import("@/data/franchises.json"), import("@/data/hindi-dubs.json"),
        import("@/data/dub-schedule.json"), import("@/data/where-to-watch.json"), import("@/data/manga-seasons.json"), import("@/data/series-characters.json"),
        import("@/data/themes.json"), import("@/data/voice-actors.json"), import("@/data/watch-order-snap.json"), import("@/data/summaries.json"),
        import("@/data/character-notes.json"), import("@/data/va-notes.json"), import("@/data/character-lines.json"), import("@/data/sequel-news.json"),
        import("@/data/season-dubs.json"), import("@/data/regional-dubs.json"), import("@/data/hindi-voice-artists.json"),
      ]);
      return {
        aliases: g(aliases.default).generated, anilist: g(animeAl.default).generated, arcs: g(arcs.default).checked, birthdays: g(birthdays.default).generated,
        casts: g(casts.default).generated, characters: g(characters.default).generated, franchises: g(franchises.default).generated, dubs: g(dubs.default).checked,
        manga: g(manga.default).checked, seriesCharacters: g(seriesChars.default).generated, themes: g(themes.default).generated, voiceActors: g(vas.default).generated,
        watchOrders: g(woSnap.default).generated, streams: g(streams.default).checked, dubSchedule: g(dubSchedule.default).checked,
        summaries: g(summaries.default).checked, charNotes: g(charNotes.default).checked, vaNotes: g(vaNotes.default).checked, charLines: g(charLines.default).checked,
        sequelNews: g(sequelNews.default).checked, seasonDubs: g(seasonDubs.default).checked, hindiVoices: g(hindiVoices.default).checked, regionalDubs: g(regionalDubs.default).checked,
      };
    })().catch((e) => { pending = null; throw e; });
  }
  return pending;
}
type DataDates = Record<"aliases" | "anilist" | "arcs" | "birthdays" | "casts" | "characters" | "franchises" | "dubs" | "manga" | "seriesCharacters" | "themes" | "voiceActors" | "watchOrders" | "streams" | "dubSchedule" | "summaries" | "charNotes" | "vaNotes" | "charLines" | "sequelNews" | "seasonDubs" | "hindiVoices" | "regionalDubs", string | null | undefined>;

/**
 * The last release that changed most pages' content (templates, new sections). Bump it with such a release;
 * no page claims an older change than this.
 */
export const SITE_UPDATED = "2026-11-11"; // 11 Nov: verdicts, character/VA sections, capped descriptions

/** Birthday date and month pages' template: 14 Nov added "at a glance" numbers, charts and comparison tables. */
export const BIRTHDAY_PAGES_UPDATED = "2026-11-14";
/** Hindi dub hub template: 14 Nov added the numbers, charts, posters and filters (and the Apple TV fix). */
export const HINDI_HUB_UPDATED = "2026-11-14";
/** "What anime is this?" page: 14 Nov added how the search works, tips and the no-screenshot H2s. */
export const SCENE_PAGE_UPDATED = "2026-11-23";
/** /sub-vs-dub, /anime-salt-alternatives, /anime-trailers, /tamil-dub and /telugu-dub, added 15 Nov. */
export const DUB_GUIDES_ADDED = "2026-11-15";
/** Tamil and Telugu platform and best pages, and the Hindi dub status pages, went up (27 Nov 2026). */
export const REGIONAL_PAGES_ADDED = "2026-11-27";
/**
 * The per-anime Hindi dub page template last changed (28 Nov 2026: Tamil/Telugu links, follow box, related status
 * pages). Bing flagged these pages as changed but never sent via IndexNow: their sitemap date was the entry's own
 * check date (11 Nov), so the daily IndexNow job skipped them. Move this when the template changes.
 */
export const HINDI_DUB_PAGE_UPDATED = "2026-11-28";

/** Info pages, by the date their text last changed. */
export const STATIC_UPDATED: Record<string, string> = {
  "/about": "2026-11-10", "/how-we-check": "2026-11-04", "/author/harsh-lariya": "2026-11-10",
  "/privacy": "2026-11-04", "/contact": "2026-11-03", "/advertise": "2026-10-28",
};

const toTime = (d: string | Date | null | undefined) => (d ? (d instanceof Date ? d.getTime() : Date.parse(d.length === 10 ? `${d}T00:00:00Z` : d)) : NaN);

/** The latest of the given dates, never before SITE_UPDATED and never in the future. Pure. */
export function latest(now: Date, ...dates: (string | Date | null | undefined)[]): Date {
  const t = Math.max(toTime(SITE_UPDATED), ...dates.map(toTime).filter((x) => !isNaN(x)));
  return new Date(Math.min(t, now.getTime()));
}

/** Monday 00:00 UTC of this week: lastmod for pages refreshed weekly. Pure. */
export function weekStart(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

/** First day of this month, UTC: lastmod for pages refreshed monthly. Pure. */
export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
