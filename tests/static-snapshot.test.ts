import { test } from "node:test";
import assert from "node:assert/strict";
import { snapshotted } from "../scripts/static-snapshot.mjs";

test("static snapshot: pages that read the query string or are per-visitor stay with the app", () => {
  for (const p of ["/", "/hindi-dub", "/hindi-dub/movies/doraemon", "/anime/naruto", "/anime/naruto/hindi-dub", "/watch-order/naruto", "/season/2026/fall/india", "/best-anime-for-beginners", "/top-rated-x", "/character/izuku-midoriya", "/compare/bleach-vs-naruto", "/my-hero"])
    assert.equal(snapshotted(p), true, p);
  for (const p of ["/top/rated", "/best/2026", "/genre/action", "/season/2026/fall", "/short-anime", "/tonight", "/search", "/compare", "/tier-list", "/quiz/results", "/subscribed", "/unsubscribe", "/admin", "/my", "/api/geo", "/embed/x", "/random", "/__render/x", "/feed.xml", "/sitemaps/anime.xml"])
    assert.equal(snapshotted(p), false, p);
});
