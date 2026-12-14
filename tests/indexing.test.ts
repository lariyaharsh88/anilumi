import { test } from "node:test";
import assert from "node:assert/strict";
import { episodeIndexed, characterIndexed, robotsFor, searchShown, notedCharacters, INDEX, animeIndexed, hasOwnContent, ownContentSlugs, demandCharacters } from "../lib/indexing";
import { topCharacterSlugs } from "../lib/charsnap";

const ep = (n: number, over: Partial<Parameters<typeof episodeIndexed>[0]> = {}) =>
  episodeIndexed({ path: `/anime/some-show/episode/${n}`, n, upcoming: false, next: false, airIso: null, airing: true, lastAired: 10, ...over });

test("episode pages: upcoming and the newest aired stay indexed", () => {
  const inDays = (d: number) => new Date(Date.now() + d * 86400_000).toISOString();
  assert.equal(ep(11, { upcoming: true, airIso: inDays(6) }), true);
  assert.equal(ep(14, { upcoming: true, airIso: inDays(27) }), false); // weeks away: only a date so far
  assert.equal(ep(15, { upcoming: true }), false); // no date yet
  assert.equal(ep(11, { upcoming: true, next: true }), true); // the next episode, even before its date is known
  assert.equal(ep(10), true); // the newest aired
  assert.equal(ep(9), false);
  assert.equal(ep(10, { airing: false }), false); // finished show: recaps are noindexed
});

test("episode pages Google already shows stay indexed", () => {
  assert.equal(ep(5, { path: "/anime/Black-Clover-Season-2/episode/5", airing: false }), true);
});

test("characters: only pages people search (2,000+ a month) or that search already shows are indexed", async () => {
  const { searchedCharacters, CHARACTER_DEMAND_MIN, indexedCharacterSlugs } = await import("../lib/indexing");
  const all = topCharacterSlugs(5000);
  // People search Gojo's height, age and birthday (data/character-demand.json).
  assert.equal(characterIndexed("jujutsu-kaisen-satoru-gojou"), true);
  for (const s of searchedCharacters()) assert.equal(characterIndexed(s), true, s);
  const searched = new Set(searchedCharacters());
  // Notes alone no longer index a page.
  const notedOnly = notedCharacters().find((s) => !searched.has(s) && !searchShown(`/character/${s}`));
  if (notedOnly) assert.equal(characterIndexed(notedOnly), false, notedOnly);
  const plain = all.find((s) => !searchShown(`/character/${s}`) && !searched.has(s))!;
  assert.equal(characterIndexed(plain), false);
  assert.ok(CHARACTER_DEMAND_MIN >= 1000);
  assert.ok(indexedCharacterSlugs().length < 250, `still ${indexedCharacterSlugs().length} indexed`);
  assert.equal(demandCharacters().length > searchedCharacters().length, true);
});

test("voice actors, genres, best-of years and trends: popular or already in search", async () => {
  const { voiceActorIndexed, genreIndexed, bestYearIndexed, trendIndexed, watchOrderIndexed } = await import("../lib/indexing");
  assert.equal(voiceActorIndexed("/voice-actor/1-x", 3), true);
  assert.equal(voiceActorIndexed("/voice-actor/1-x", 50), false);
  assert.equal(genreIndexed("action", true), true);
  assert.equal(genreIndexed("zzz-tiny-genre", false), false);
  const now = new Date("2026-11-09");
  assert.equal(bestYearIndexed(2020, now), true);
  assert.equal(bestYearIndexed(2003, now), false);
  assert.equal(trendIndexed("zzz-genre"), false);
  // Without a guide, two core entries is "watch A then B": not indexed; three is.
  assert.equal(watchOrderIndexed("some-unknown-big-franchise", 5, 2), false);
  assert.equal(watchOrderIndexed("some-unknown-big-franchise", 5, 3), true);
});

test("robotsFor", () => {
  // Indexed pages repeat the layout's rules; `undefined` dropped them (no max-image-preview:large on most pages).
  assert.deepEqual(robotsFor(true), INDEX);
  assert.equal(INDEX.googleBot["max-image-preview"], "large");
  assert.deepEqual(robotsFor(false), { index: false, follow: true });
});

test("watch orders: editor guides and 3+ parts indexed, two-part franchises not", async () => {
  const { watchOrderIndexed, franchiseParts } = await import("../lib/indexing");
  assert.equal(watchOrderIndexed("naruto", 25), true); // editor guide
  assert.equal(franchiseParts("attack-on-titan")! >= 3, true);
  assert.equal(watchOrderIndexed("some-unknown-two-parter", 2), false);
  assert.equal(watchOrderIndexed("some-unknown-big-franchise", 5), true);
  // One season plus recaps and OVAs: nothing to order.
  assert.equal(watchOrderIndexed("some-unknown-big-franchise", 5, 1), false);
});

test("similar pages and character tables: only the ones search already shows", async () => {
  const { similarIndexed, similarSlugs, characterTableIndexed, nextSeasonIndexed } = await import("../lib/indexing");
  const shown = similarSlugs();
  assert.ok(shown.length < 50);
  // Every listed page is indexed unless the Dec 2026 prune dropped it; a pruned page says noindex even with editor
  // picks (the sitemap drops it too, lib/sitemap-entries.ts).
  const { pruned } = await import("../lib/prune");
  for (const s of shown) assert.equal(similarIndexed(s), !pruned(`/similar/${s}`), s);
  assert.equal(similarIndexed("blue-lock"), false);
  assert.equal(similarIndexed("zzz-not-a-real-anime"), false);
  assert.equal(characterTableIndexed("zzz-not-a-real-anime"), false);
  // Next season: news, or a title popular enough that people ask anyway.
  assert.equal(nextSeasonIndexed(true), true);
  assert.equal(nextSeasonIndexed(false), false);
});

test("anime pages: popular, airing or announced with a following, or researched; franchise data isn't inherited", () => {
  const a = (slug: string, userCount: number, status: string) => ({ slug, userCount, status });
  assert.equal(animeIndexed(a("zz-big", 80_000, "finished"), false), true);
  assert.equal(animeIndexed(a("zz-airing", 270, "current"), false), true);
  assert.equal(animeIndexed(a("zz-airing-tiny", 8, "current"), false), false);
  assert.equal(animeIndexed(a("zz-announced", 45, "upcoming"), false), true);
  assert.equal(animeIndexed(a("zz-announced-tiny", 15, "upcoming"), false), false);
  assert.equal(animeIndexed(a("zz-plain", 9_000, "finished"), false), false);
  assert.equal(animeIndexed(a("zz-plain", 9_000, "finished"), true), true);
  // Searched by name despite a small following (Dragon Ball Kai 40.5K searches a month in the US).
  assert.equal(animeIndexed(a("dragon-ball-kai", 27_000, "finished"), false), true);
  assert.equal(animeIndexed(a("dandadan-2", 40_000, "finished"), false), true); // sequel season, smaller following
  // Hindi dub research on the title itself counts; an OVA of a researched series doesn't.
  assert.equal(hasOwnContent("otomege-sekai-wa-mob-ni-kibishii-sekai-desu"), true);
  assert.equal(hasOwnContent("attack-on-titan-ova"), false);
  // The sitemap lists exactly the researched titles (lib/sitemap-entries.ts).
  assert.ok(ownContentSlugs().every(hasOwnContent));
});

test("searched character lists: each has a table and at least 3 verified notes for its main cast", async () => {
  const { SEARCHED_CHARACTER_TABLES, characterTableIndexed } = await import("../lib/indexing");
  const { characterTable } = await import("../lib/charsnap");
  const { notedCast } = await import("../lib/charnotes");
  for (const slug of Object.keys(SEARCHED_CHARACTER_TABLES)) {
    const rows = characterTable(slug) ?? characterTable(slug, undefined, undefined, 0);
    assert.ok(rows, `${slug}: no character table`);
    assert.ok(notedCast(rows).length >= 3, `${slug}: ${notedCast(rows).length} noted characters`);
    assert.equal(characterTableIndexed(slug), true);
  }
});

test("release list: real paths, a valid date, and dated pages go to the sitemap as changed", async () => {
  const data = (await import("../data/release-urls.json")).default as { date: string; paths: string[] };
  const { inRelease, RELEASE_DATE } = await import("../lib/release");
  assert.ok(!isNaN(new Date(RELEASE_DATE).getTime()));
  assert.equal(new Set(data.paths).size, data.paths.length);
  for (const p of data.paths) assert.ok(p.startsWith("/") && (p === "/" || !p.endsWith("/")) && inRelease(p), p);
  assert.equal(inRelease("/zzz-not-in-release"), false);
});

test("studio pages: the major studios are indexed and in the sitemap; duplicates and the long tail aren't", async () => {
  const { studioIndexed, INDEXED_STUDIOS } = await import("../lib/indexing");
  assert.equal(studioIndexed("mappa"), true);
  assert.equal(studioIndexed("studio-pierrot"), true);
  assert.equal(studioIndexed("pierrot"), false); // Kitsu's 16-title duplicate of Studio Pierrot
  assert.equal(studioIndexed("studio-ghibli"), false); // has its own page, /studio-ghibli
  assert.equal(new Set(INDEXED_STUDIOS).size, INDEXED_STUDIOS.length);
});

import { pruned } from "../lib/prune";
import pruneList from "../data/index-prune.json";
import { watchOrderIndexed, SEARCHED_ANIME, INDEXED_STUDIOS, searchedCharacters } from "../lib/indexing";

test("index prune (Dec 2026): pruned pages are noindexed, never a page on a search-demand list", () => {
  const paths = (pruneList as { paths: string[] }).paths;
  assert.ok(paths.length > 100 && paths.length < 1500, String(paths.length)); // round 2 (14 Dec) took it to ~1,100
  for (const s of SEARCHED_ANIME) assert.equal(pruned(`/anime/${s}`), false, s);
  for (const s of INDEXED_STUDIOS) assert.equal(pruned(`/studio/${s}`), false, s);
  for (const s of searchedCharacters()) assert.equal(pruned(`/character/${s}`), false, s);
  const anime = paths.find((p) => /^\/anime\/[^/]+$/.test(p));
  if (anime) assert.equal(animeIndexed({ slug: anime.split("/")[2], userCount: 10_000_000, status: "finished" }, true), false);
  const ch = paths.find((p) => p.startsWith("/character/"));
  if (ch) assert.equal(characterIndexed(ch.split("/")[2]), false);
  const wo = paths.find((p) => p.startsWith("/watch-order/"));
  if (wo) assert.equal(watchOrderIndexed(wo.split("/")[2], 20, 10), false);
  assert.equal(pruned("/hindi-dub"), false);
});
