import { test } from "node:test";
import assert from "node:assert/strict";
import { dispatchDue, dueWorkflows } from "../edge/schedule.js";

const at = (iso: string) => dueWorkflows(new Date(iso)) as string[];

test("edge cron: alerts every tick, AniList hourly, airing every 3 h, warm-up and release check every 6 h, health daily", () => {
  assert.deepEqual(at("2026-11-06T01:35:00Z"), ["alerts.yml", "post.yml"]);
  assert.deepEqual(at("2026-11-06T19:35:00Z"), ["alerts.yml"]); // 01:05 IST: no channel posts overnight
  assert.deepEqual(at("2026-11-06T01:05:00Z"), ["alerts.yml", "anilist-sync.yml"]);
  assert.deepEqual(at("2026-11-06T03:05:00Z"), ["alerts.yml", "anilist-sync.yml", "airing.yml"]);
  assert.deepEqual(at("2026-11-06T06:35:00Z"), ["alerts.yml", "post.yml"]);
  assert.deepEqual(at("2026-11-06T20:35:00Z"), ["alerts.yml", "static.yml"]);
  assert.deepEqual(at("2026-11-06T18:35:00Z"), ["alerts.yml", "sites-static.yml"]);
  assert.deepEqual(at("2026-11-06T05:35:00Z"), ["alerts.yml", "health.yml", "post.yml"]);
  assert.deepEqual(at("2026-11-06T06:05:00Z"), ["alerts.yml", "anilist-sync.yml", "airing.yml", "sitemap.yml", "release.yml"]);
  assert.deepEqual(at("2026-11-06T12:05:00Z"), ["alerts.yml", "anilist-sync.yml", "airing.yml", "release.yml"]);
  // Over a day: 48 alert runs, 24 AniList syncs, 8 airing snapshots, 4 warm-ups, 1 health check, 1 sitemap, 4 release checks, 17 channel posts.
  const day = Array.from({ length: 48 }, (_, i) => at(new Date(Date.UTC(2026, 10, 6, Math.floor(i / 2), i % 2 ? 35 : 5)).toISOString())).flat();
  const n = (f: string) => day.filter((x) => x === f).length;
  assert.deepEqual([n("alerts.yml"), n("anilist-sync.yml"), n("airing.yml"), n("static.yml"), n("sites-static.yml"), n("health.yml"), n("sitemap.yml"), n("release.yml"), n("post.yml")], [48, 24, 8, 1, 2, 1, 1, 4, 17]);
});

test("edge cron: dispatches each due workflow on main, and nothing without a token", async () => {
  const calls: { url: string; body: string; auth: string }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: String(init.body), auth: (init.headers as Record<string, string>).authorization });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  const log = console.log;
  console.log = () => {};
  try {
    await dispatchDue({}, new Date("2026-11-06T03:05:00Z"));
    assert.equal(calls.length, 0);
    await dispatchDue({ GH_DISPATCH_TOKEN: "t" }, new Date("2026-11-06T03:05:00Z"));
    assert.deepEqual(calls.map((c) => c.url.split("/workflows/")[1]), ["alerts.yml/dispatches", "anilist-sync.yml/dispatches", "airing.yml/dispatches"]);
    assert.ok(calls.every((c) => c.body === '{"ref":"main"}' && c.auth === "Bearer t" && c.url.includes("/repos/lariyaharsh88/anilumi/")));
    calls.length = 0;
    await dispatchDue({ GH_DISPATCH_TOKEN: "t" }, new Date("2026-11-06T12:05:00Z"));
    const release = calls.find((c) => c.url.includes("/release.yml/"));
    assert.equal(release?.body, '{"ref":"main","inputs":{"force":"false"}}', "the cron never forces a release");
    calls.length = 0;
    await dispatchDue({ GH_DISPATCH_TOKEN: "t" }, new Date("2026-11-06T08:35:00Z"));
    const post = calls.find((c) => c.url.includes("/post.yml/"));
    assert.ok(post?.url.includes("/repos/lariyaharsh88/channel-bots/"), "channel posts start in the channel-bots repo");
  } finally {
    globalThis.fetch = real;
    console.log = log;
  }
});

test("edge cache: tracking tags don't split the cache, real parameters stay", async () => {
  const { cleanSearch } = await import("../edge/worker.js");
  assert.equal(cleanSearch("?utm_source=telegram&utm_medium=channel"), "");
  assert.equal(cleanSearch("?utm_source=whatsapp&page=2&fbclid=abc"), "?page=2");
  assert.equal(cleanSearch("?_rsc=1x&utm_campaign=starter"), "?_rsc=1x");
  assert.equal(cleanSearch("?q=naruto"), "?q=naruto");
  assert.equal(cleanSearch(""), "");
});

test("edge cache: only query parameters a page reads are cached", async () => {
  const { knownSearch } = await import("../edge/worker.js");
  assert.ok(knownSearch("?page=2&sort=rated"));
  assert.ok(knownSearch("?_rsc=1x"));
  assert.ok(knownSearch(""));
  assert.equal(knownSearch("?x=1"), false);
  assert.equal(knownSearch("?page=2&cachebust=9"), false);
});

test("edge: a last-good copy's age comes from its stored-at stamp; unstamped copies count as expired", async () => {
  const { copyAge } = await import("../edge/worker.js");
  const now = Date.UTC(2026, 10, 17, 12);
  assert.equal(copyAge(new Response("", { headers: { "x-stored-at": String(now - 3600_000) } }), now), 3600);
  assert.equal(copyAge(new Response(""), now), Infinity);
  assert.equal(copyAge(new Response("", { headers: { "x-stored-at": "garbage" } }), now), Infinity);
});

test("edge: only /hi and its subpages are treated as Hindi", async () => {
  const { isHindiPath } = await import("../edge/worker.js");
  assert.equal(isHindiPath("/hi"), true);
  assert.equal(isHindiPath("/hi/hindi-dub"), true);
  assert.equal(isHindiPath("/hi/anime/naruto"), true);
  assert.equal(isHindiPath("/hindi-dub"), false);
  assert.equal(isHindiPath("/history"), false);
});
