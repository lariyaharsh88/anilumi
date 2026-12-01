import { test } from "node:test";
import assert from "node:assert/strict";
import { SITES, snapshotted } from "../scripts/site-snapshot.mjs";

test("site snapshot: query-string, per-visitor and API paths stay with each app", () => {
  const k = SITES.kundlijyoti, h = SITES.harshonroads;
  for (const p of ["/", "/rashifal/mesh", "/hi/rashifal", "/panchang", "/vrat-katha/ekadashi"]) assert.equal(snapshotted(k, p), true, p);
  for (const p of ["/api/x", "/embed/panchang/delhi", "/widget", "/report/abc", "/settings", "/chat", "/sitemap.xml"]) assert.equal(snapshotted(k, p), false, p);
  for (const p of ["/", "/about", "/alwar-vs-bundi", "/destinations/jaipur", "/blog/some-post"]) assert.equal(snapshotted(h, p), true, p);
  for (const p of ["/destinations", "/blog", "/compare", "/hotels/stay/1", "/trip-planner", "/hi/trip-planner", "/trips/9", "/admin/leads", "/discover"]) assert.equal(snapshotted(h, p), false, p);
});
