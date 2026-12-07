// Moves the large JSON snapshots out of the Worker's JavaScript and into Text modules, after `opennextjs-cloudflare
// build` and before wrangler bundles the Worker (wrangler.jsonc "build" runs this on every deploy, preview and dev).
//
// Why: webpack inlines every imported data/*.json as JSON.parse(`…`) in the server bundle, ~12 MB of the 34 MB
// handler. A Worker parses its whole script on every cold start, and on 7 Dec 2026 most requests to the app were cold
// starts costing 235-550 ms of CPU each, even for a route that only returns the commit id. A Text module reaches the
// Worker as a plain string: nothing to scan as code, and each JSON.parse still runs only when a page first needs that
// data, as before. App code is unchanged.
//
// Idempotent: a handler already processed is left alone. Each literal is cooked, checked to be valid JSON and written
// minified; anything that doesn't check out stays inline. Usage: node scripts/externalize-data.mjs [handler.mjs]
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const MIN = 20_000; // characters: only the big snapshots, not small inline JSON
const MARK = "/* anilumi: data externalized */";
const DIR = "anilumi-data";

/** The string value of a template literal's raw text with no substitutions, or null when it has any. Pure. */
export function cookTemplate(raw) {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === "$" && raw[i + 1] === "{") return null; // a substitution: not a plain literal
    if (c === "`") return null; // an unescaped backtick would have ended the literal
    if (c !== "\\") { out += c; continue; }
    const n = raw[++i];
    if (n === "n") out += "\n";
    else if (n === "t") out += "\t";
    else if (n === "r") out += "\r";
    else if (n === "b") out += "\b";
    else if (n === "f") out += "\f";
    else if (n === "v") out += "\v";
    else if (n === "0" && !/[0-9]/.test(raw[i + 1] || "")) out += "\0";
    else if (n === "x") { out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 3), 16)); i += 2; }
    else if (n === "u") {
      if (raw[i + 1] === "{") { const end = raw.indexOf("}", i); out += String.fromCodePoint(parseInt(raw.slice(i + 2, end), 16)); i = end; }
      else { out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 5), 16)); i += 4; }
    } else if (n === "\r") { if (raw[i + 1] === "\n") i++; } // line continuation
    else if (n === "\n" || n === " " || n === " ") { /* line continuation */ }
    else out += n; // \\ \` \$ \' \" and any other identity escape
  }
  return out;
}

/**
 * Replaces each big JSON.parse(`…`) in `src` with JSON.parse(<Text module import>). Returns the new source and the
 * files to write ({ name, text }), or null when `src` was already processed. Pure.
 */
export function externalize(src, min = MIN) {
  if (src.includes(MARK)) return null;
  const files = [];
  const seen = new Map(); // text -> index: webpack inlines a file once per chunk that imports it
  const re = /JSON\.parse\(`((?:[^`\\]|\\[\s\S])*)`\)/g;
  const body = src.replace(re, (whole, raw) => {
    if (raw.length < min) return whole;
    const text = cookTemplate(raw);
    if (text === null) return whole;
    let value;
    try { value = JSON.parse(text); } catch { return whole; }
    const json = JSON.stringify(value);
    let n = seen.get(json);
    if (n === undefined) { n = files.length; seen.set(json, n); files.push({ name: `${n}.txt`, text: json }); }
    return `JSON.parse(__anilumiData${n})`;
  });
  const imports = files.map((f, n) => `import __anilumiData${n} from "./${DIR}/${f.name}";`).join("\n");
  return { source: `${MARK}\n${imports}\n${body}`, files };
}

function main() {
  const file = process.argv[2] || ".open-next/server-functions/default/handler.mjs";
  if (!existsSync(file)) { console.log(`externalize-data: ${file} not found (run opennextjs-cloudflare build first); skipped`); return; }
  const src = readFileSync(file, "utf8");
  const out = externalize(src);
  if (!out) { console.log("externalize-data: already done"); return; }
  const dir = join(dirname(file), DIR);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const f of out.files) writeFileSync(join(dir, f.name), f.text);
  writeFileSync(file, out.source);
  const mb = (n) => (n / 1e6).toFixed(1);
  const moved = out.files.reduce((a, f) => a + f.text.length, 0);
  console.log(`externalize-data: ${out.files.length} snapshots (${mb(moved)} MB) moved to Text modules; handler ${mb(src.length)} -> ${mb(out.source.length)} MB`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
