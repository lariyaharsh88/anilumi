/**
 * The best anime of 2026 (data/best-2026.json, from AniList by scripts/fetch-best-year.mts): every TV series, ONA and
 * film that started in 2026 with an AniList score, ranked by that score weighted towards the year's average for
 * titles few people have rated (so an 8.9 from 6,000 members doesn't outrank an 8.7 from 240,000). Pure.
 */
import data from "@/data/best-2026.json";

export type YearTitle = {
  id: number; k: string | null; t: string; r: string | null; f: string; e: number | null; st: string; se: string | null; m: number | null;
  s: number; p: number; g: string[]; c: string; i: string | null; studio: string | null; sq: boolean; tags: string[];
};
export type Ranked = YearTitle & { w: number };

const D = data as { generated: string; year: number; minPopularity: number; titles: YearTitle[] };
export const BEST_YEAR = D.year;
export const BEST_YEAR_UPDATED = D.generated;
export const BEST_YEAR_MIN_MEMBERS = D.minPopularity;
/** Members it takes for a score to count fully: below this the score leans towards the year's average. */
export const BEST_YEAR_PRIOR = 30000;

const titles = D.titles.filter((t) => t.k);
const mean = titles.reduce((n, t) => n + t.s, 0) / (titles.length || 1);
const ranked: Ranked[] = titles.map((t) => ({ ...t, w: (t.p * t.s + BEST_YEAR_PRIOR * mean) / (t.p + BEST_YEAR_PRIOR) })).sort((a, b) => b.w - a.w);

/** Every rated title from the year, best first. */
export const bestOfYear = (): Ranked[] => ranked;
/** Series (TV and ONA) only: what people mean by "best anime of the year". */
export const bestSeries = (): Ranked[] => ranked.filter((t) => t.f !== "MOVIE");
/** New stories only: no sequel seasons or sequel films. */
export const bestNew = (): Ranked[] => bestSeries().filter((t) => !t.sq);
export const bestMovies = (): Ranked[] => ranked.filter((t) => t.f === "MOVIE");
export const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
export type YearSeason = (typeof SEASONS)[number];
/** A season's series, best first. Films are left out (they rarely carry a season). */
export const bestInSeason = (s: YearSeason): Ranked[] => bestSeries().filter((t) => t.se === s);
/** The year's most-watched titles: AniList members who added them, most first. */
export const mostPopular = (): Ranked[] => [...ranked].sort((a, b) => b.p - a.p);
export const seasonLabel = (s: string | null) => (s ? s[0] + s.slice(1).toLowerCase() : "");
export const formatLabel = (f: string) => (f === "MOVIE" ? "Film" : f === "ONA" ? "Web series" : "TV");
