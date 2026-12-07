import { test } from "node:test";
import assert from "node:assert/strict";
import { cookTemplate, externalize } from "../scripts/externalize-data.mjs";

test("externalize-data: template literals cook like JavaScript", () => {
  const raws = ["plain", "a\\`b", "dollar \\${x}", "back\\\\slash", "quote \\\" and \\'", "nl\\nx", "\\u00e9 \\u{1F600} \\x41", "日本語 ★"];
  for (const raw of raws) assert.equal(cookTemplate(raw), (0, eval)("`" + raw + "`"), raw);
  assert.equal(cookTemplate("has ${sub}"), null); // a substitution is not a plain literal
});

test("externalize-data: big JSON literals become Text module imports, small ones stay inline", () => {
  const big = JSON.stringify({ names: Array.from({ length: 50 }, (_, i) => `name-${i} \`q\``) });
  const raw = big.replace(/\\/g, "\\\\").replace(/`/g, "\\`");
  const src = `a=JSON.parse(\`${raw}\`);b=JSON.parse(\`{"x":1}\`);c=JSON.parse(\`${raw}\`);`;
  const out = externalize(src, 100)!;
  assert.equal(out.files.length, 1, "the same data twice is one module");
  assert.deepEqual(JSON.parse(out.files[0].text), JSON.parse(big));
  assert.match(out.source, /import __anilumiData0 from "\.\/anilumi-data\/0\.txt";/);
  assert.match(out.source, /a=JSON\.parse\(__anilumiData0\);b=JSON\.parse\(`\{"x":1\}`\);c=JSON\.parse\(__anilumiData0\);/);
  assert.equal(externalize(out.source, 100), null, "a processed handler is left alone");
});

test("externalize-data: a literal that isn't valid JSON stays inline", () => {
  const src = `x=JSON.parse(\`${"not json ".repeat(20)}\`)`;
  assert.equal(externalize(src, 10)!.files.length, 0);
});
