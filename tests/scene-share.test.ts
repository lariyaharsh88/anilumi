import { test } from "node:test";
import assert from "node:assert/strict";
import { shareHash, parseShareHash } from "../lib/scene";

test("a shared scene link round-trips", () => {
  const h = shareHash({ anilistId: 21034, episode: 5, at: 754.6 });
  assert.equal(h, "#found=21034.5.755");
  assert.deepEqual(parseShareHash(h), { anilistId: 21034, episode: 5, at: 755 });
});

test("a film has no episode", () => {
  assert.deepEqual(parseShareHash(shareHash({ anilistId: 199, episode: null, at: 60 })), { anilistId: 199, episode: null, at: 60 });
});

test("anything else in the fragment is ignored", () => {
  for (const h of ["", "#watch", "#found=", "#found=abc.1.2", "#found=0.1.2", "#found=1.2", "#found=1.2.3<script>", "#found=12345678.1.1"]) assert.equal(parseShareHash(h), null, h);
});
