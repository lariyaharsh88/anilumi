import test from "node:test";
import assert from "node:assert/strict";
import { words, sharedRuns, isName } from "../lib/overlap";

test("words drops markup, credits and punctuation", () => {
  assert.deepEqual(words("<i>Luffy's</i> crew! (Source: MAL Rewrite)"), ["luffys", "crew"]);
  assert.deepEqual(words("Eren ~!dies!~ at the end"), ["eren", "dies", "at", "the", "end"]);
});

test("no shared run of six words: empty", () => {
  assert.deepEqual(sharedRuns("A boy sets out to sea to find a treasure.", "Monkey D. Luffy wants to become King of the Pirates."), []);
});

test("a shared run of six words is reported, overlapping runs merged", () => {
  const src = "Gol D. Roger was known as the Pirate King, the strongest and most infamous being to have sailed the Grand Line.";
  const ours = "Long ago, the strongest and most infamous being to have sailed the seas hid his treasure.";
  assert.deepEqual(sharedRuns(ours, src), ["the strongest and most infamous being to have sailed the"]);
});

test("five shared words are not a run of six", () => {
  assert.deepEqual(sharedRuns("he was known as the king of nothing", "known as the king of pirates"), []);
});

test("names and titles can be left out: they can't be said another way", () => {
  const src = "Koyomi meets Kiss-shot Acerola-orion Heart-under-blade, and later reads The Saga of Tanya the Evil.";
  assert.deepEqual(sharedRuns("He saved Kiss-shot Acerola-orion Heart-under-blade in spring.", src, 6, { names: false }), []);
  assert.deepEqual(sharedRuns("He saved Kiss-shot Acerola-orion Heart-under-blade in spring.", src).length, 1);
  const t = (s: string) => s.split(" ").map((w) => ({ w, cap: /^[A-Z]/.test(w) }));
  assert.equal(isName(t("Rats in the House of the Dead")), true);
  assert.equal(isName(t("to challenge him to a duel")), false);
  assert.equal(isName(t("Emma Norman and Ray are the")), false);
});
