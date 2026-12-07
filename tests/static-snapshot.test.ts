import { test } from "node:test";
import assert from "node:assert/strict";
import { snapshotted } from "../scripts/static-snapshot.mjs";

test("static snapshot: pages that read the query string or are per-visitor stay with the app", () => {
  for (const p of ["/", "/hindi-dub", "/hindi-dub/movies/doraemon", "/anime/naruto", "/anime/naruto/hindi-dub", "/watch-order/naruto", "/season/2026/fall/india", "/best-anime-for-beginners", "/top-rated-x", "/character/izuku-midoriya", "/compare/bleach-vs-naruto", "/my-hero"])
    assert.equal(snapshotted(p), true, p);
  for (const p of ["/top/rated", "/best/2026", "/genre/action", "/season/2026/fall", "/short-anime", "/tonight", "/search", "/compare", "/tier-list", "/quiz/results", "/subscribed", "/unsubscribe", "/admin", "/my", "/api/geo", "/embed/x", "/random", "/__render/x", "/feed.xml", "/sitemaps/anime.xml"])
    assert.equal(snapshotted(p), false, p);
});

import { dueToday, weekday } from "../scripts/static-snapshot.mjs";

test("static snapshot: hubs daily, every other page once a week on a fixed day, everything after a release", () => {
  for (const p of ["/", "/hindi-dub", "/hindi-dub/movies/doraemon", "/tamil-dub/best", "/hi/hindi-dub", "/schedule", "/season/2026/fall/india", "/birthdays/december/1"])
    for (let d = 0; d < 7; d++) assert.equal(dueToday(p, d, false), true, `${p} day ${d}`);
  const p = "/watch-order/naruto";
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => dueToday(p, d, false));
  assert.deepEqual(days, [weekday(p)]);
  assert.equal(dueToday(p, (weekday(p) + 1) % 7, true), true);
  assert.equal(dueToday("/anime/naruto-shippuden", (weekday("/anime/naruto-shippuden") + 1) % 7, false, new Set(["/anime/naruto-shippuden"])), true);
  // About a seventh of the long tail each day.
  const tail = Array.from({ length: 700 }, (_, i) => `/anime/show-${i}`);
  const today = tail.filter((x) => dueToday(x, 3, false)).length;
  assert.ok(today > 60 && today < 140, String(today));
});

import { isSitemap } from "../scripts/static-snapshot.mjs";

test("static snapshot: only complete sitemaps are saved", () => {
  assert.equal(isSitemap('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="x"><url><loc>https://anilumi.in/</loc></url></urlset>\n'), true);
  assert.equal(isSitemap('<?xml version="1.0"?><sitemapindex xmlns="x"><sitemap><loc>a</loc></sitemap></sitemapindex>'), true);
  assert.equal(isSitemap('<?xml version="1.0"?><urlset xmlns="x"><url><loc>a</loc>'), false); // cut short
  assert.equal(isSitemap("<!DOCTYPE html><html>Just a moment…</html>"), false); // a challenge page
  assert.equal(isSitemap(""), false);
});
