import test from "node:test";
import assert from "node:assert/strict";
import { outboundService } from "../lib/outbound";

test("outboundService names streaming services and partners", () => {
  assert.equal(outboundService("https://www.crunchyroll.com/series/GRMG8ZQZR/one-piece", "anilumi.in"), "crunchyroll");
  assert.equal(outboundService("https://www.netflix.com/in/title/80107103", "anilumi.in"), "netflix");
  assert.equal(outboundService("https://www.primevideo.com/detail/0ABC", "anilumi.in"), "prime-video");
  assert.equal(outboundService("https://www.amazon.in/gp/video/detail/B0ABC", "anilumi.in"), "prime-video");
  assert.equal(outboundService("https://www.amazon.in/s?k=naruto+manga&tag=x-21", "anilumi.in"), "amazon");
  assert.equal(outboundService("https://www.youtube.com/@MuseIndia", "anilumi.in"), "youtube");
  assert.equal(outboundService("https://www.jiohotstar.com/in/shows/x", "anilumi.in"), "jiohotstar");
  assert.equal(outboundService("https://example.org/page", "anilumi.in"), "other");
});

test("outboundService ignores our own pages and non-web links", () => {
  assert.equal(outboundService("https://anilumi.in/hindi-dub", "anilumi.in"), null);
  assert.equal(outboundService("https://www.anilumi.in/hindi-dub", "anilumi.in"), null);
  assert.equal(outboundService("mailto:hi@anilumi.in", "anilumi.in"), null);
  assert.equal(outboundService("/hindi-dub", "anilumi.in"), null);
});
