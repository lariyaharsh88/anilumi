/**
 * Affiliate plumbing. Links degrade to plain URLs while a tag is unset.
 *  Amazon Associates tags, one per store (they're public, so they live here; env overrides for testing):
 *    NEXT_PUBLIC_AMAZON_TAG       amazon.com, e.g. anilumi-20
 *    NEXT_PUBLIC_AMAZON_TAG_IN    amazon.in,  e.g. anilumi-21
 *  NEXT_PUBLIC_AFFILIATE_WRAP   e.g. https://go.skimresources.com/?id=XXX&url=  → wraps streaming URLs
 */
export type Store = "us" | "in";

// From Associates Central (affiliate-program.amazon.com and affiliate.amazon.in), once the accounts are approved.
const DEFAULT_TAGS: Record<Store, string> = { us: "harshmedia98-20", in: "harshmedia98-21" };
const TAGS: Record<Store, string> = {
  us: process.env.NEXT_PUBLIC_AMAZON_TAG || DEFAULT_TAGS.us,
  in: process.env.NEXT_PUBLIC_AMAZON_TAG_IN || DEFAULT_TAGS.in,
};
const HOST: Record<Store, string> = { us: "www.amazon.com", in: "www.amazon.in" };
const WRAP = process.env.NEXT_PUBLIC_AFFILIATE_WRAP || "";
// OneLink instance id (Associates Central → Tools → OneLink, US account): the adInstanceId in its script tag.
export const ONELINK_ID = process.env.NEXT_PUBLIC_AMAZON_ONELINK_ID || "";

export function streamLink(url: string): string {
  return WRAP ? `${WRAP}${encodeURIComponent(url)}` : url;
}

// Search departments, which each store names differently: books (manga, light novels), video (Blu-ray), toys
// (figures). "all" searches every department (posters, apparel).
export type Dept = "books" | "video" | "toys" | "all";
const DEPT: Record<Exclude<Dept, "all">, Record<Store, string>> = { books: { us: "stripbooks", in: "stripbooks" }, video: { us: "movies-tv", in: "dvd" }, toys: { us: "toys-and-games", in: "toys" } };

/** A search on one Amazon store and department, with that store's tag when set. Pure. */
export function amazonSearch(query: string, store: Store = "us", dept: Dept = "books"): string {
  const u = new URL(`https://${HOST[store]}/s`);
  u.searchParams.set("k", query);
  if (dept !== "all") u.searchParams.set("i", DEPT[dept][store]);
  if (TAGS[store]) u.searchParams.set("tag", TAGS[store]);
  return u.toString();
}

/** Whether any Amazon link earns a commission (then the Associates disclosure must show). */
export const amazonTagged = () => Boolean(TAGS.us || TAGS.in);

/** Amazon store for a visitor's time zone: India gets amazon.in, everyone else amazon.com. Pure. */
export const storeForZone = (tz: string | undefined): Store => (tz === "Asia/Kolkata" || tz === "Asia/Calcutta" ? "in" : "us");

/**
 * Amazon store for a visitor: amazon.in for an Indian time zone, or (time zone set elsewhere, e.g. a phone left on UTC)
 * a browser language set for India (en-IN, hi, ta, te, ...). Everyone else gets amazon.com. Pure.
 */
const INDIAN_LANGS = /^(hi|ta|te|bn|mr|gu|kn|ml|pa|or|as|ur)(-|$)|-IN$/i;
export const storeFor = (tz: string | undefined, langs: readonly string[] = []): Store =>
  storeForZone(tz) === "in" || langs.some((l) => INDIAN_LANGS.test(l)) ? "in" : "us";

export const affiliateRel = "noopener nofollow sponsored";

/**
 * Anime Art Academy (Teachable affiliate, 40% of each sale, monthly plans recurring, 365-day attribution; approved
 * 6 Dec 2026). The personal link is in the school's Admin Dashboard → Links & Resources. Empty: the promo
 * (components/DrawPromo.tsx) renders nothing.
 */
// Teachable credits affiliate sales by `affcode` (the link on the school's affiliate dashboard, Links & Resources: 40%
// commission, 365-day attribution). The site carried only `referral_code=4RS6HV` from 7 Dec, which the affiliate
// dashboard doesn't use, so sales may not have been credited (28 Dec 2026: no transactions on the dashboard). Both stay on the link:
// 4RS6HV came with the partnership and may be tracked separately. Public codes, like the Amazon tags.
export const ANIME_ART_ACADEMY_URL = process.env.NEXT_PUBLIC_ANIME_ART_ACADEMY_URL || "https://animeartacademy.com/p/anime-art-academy-free-taster-course?affcode=114083_5-t6wmwh&referral_code=4RS6HV";
/** The free taster course (two lessons with feedback): the feature page's fallback while no referral link is set. */
export const ANIME_ART_ACADEMY_TASTER = "https://animeartacademy.com/p/anime-art-academy-free-taster-course";
