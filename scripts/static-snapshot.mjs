// Static copy of the site's indexed pages, served by the edge Worker as Workers static assets (edge/wrangler.toml,
// [assets]). Cloudflare serves a static asset without running any Worker, so visitors, search engines and scrapers
// on these pages cost no Workers CPU, no R2 operations and no Worker requests. Nov 2026's bill was $117 of usage,
// mostly R2 page-cache writes and reads plus render CPU, nearly all of it for these same pages.
//
// Each page is rendered fresh by the app through /__render/<path> (the edge Worker passes it to the app without
// caching it; noindexed, never linked), saved as static-out/<path>/index.html, and every build file the page
// names (/_next/static/…, CSS fonts included) is saved beside it, so a saved page never depends on the app's
// current build. Pages that read the query string (pagination, filters, search) are left to the app: a static
// asset ignores the query string. Anything not saved here (the long tail, APIs, images) still goes to the
// edge Worker and the app as before.
//
// Runs from .github/workflows/static.yml (daily, and after each release), then `wrangler deploy` uploads only the
// files that changed. Usage: node scripts/static-snapshot.mjs [baseUrl]   (env: WARM_KEY, CONC=4, LIMIT, OUT, FULL=1)
// Daily runs render only the pages due (dueToday) and keep the rest from the live static copies; FULL=1 renders all.
import { mkdirSync, writeFileSync, rmSync, readdirSync, statSync, copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const base = (process.argv[2] || "https://anilumi.in").replace(/\/$/, "");
const OUT = process.env.OUT || "static-out";
const CONC = Number(process.env.CONC) || 4;
const LIMIT = Number(process.env.LIMIT) || Infinity;
const FULL = process.env.FULL === "1" || process.env.FULL === "true"; // after a release: render every page
const UA = "AniLumi static snapshot (+https://anilumi.in)";
// The zone's bot rules let requests with the warm-up key through (Cloudflare custom rule 1).
const headers = { "user-agent": UA, ...(process.env.WARM_KEY ? { "x-anilumi-warm": process.env.WARM_KEY } : {}) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Routes whose page reads the query string (app/**\/page.tsx using searchParams), per-visitor pages, and paths
 * the app answers dynamically. A static copy would answer /genre/action?page=2 with page 1. Exported for tests.
 */
export const DYNAMIC = /^\/(top|best|genre|season\/\d{4}\/(winter|spring|summer|fall)$|short-anime|tonight|search|compare$|tier-list|quiz\/results|subscribed|unsubscribe|admin|my|api|embed|random$|__render)(\/|$)/;
/** Whether a sitemap path gets a static copy. Pure. */
export const snapshotted = (path) => !DYNAMIC.test(path) && !/\.[a-z0-9]+$/i.test(path) && !path.includes("?");

/**
 * Pages re-rendered every day: the hubs whose lists, dates and countdowns change daily, and the pages visitors open
 * most (data/warm-priority.json `visitors`). Exported for tests.
 */
export const DAILY = /^\/($|hi\/hindi-dub|hindi-dub|tamil-dub|telugu-dub|dub-schedule|new-dubs|schedule|upcoming-seasons|anime-trailers|news|on-this-day|birthdays|season\/|what-anime-is-this$|anime-streaming-sites$|best-anime$|hype|trends)/;
/** Stable 0-6 bucket for a path: each other page is re-rendered once a week, on its own day. Pure. */
export const weekday = (path) => [...path].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 7;
/**
 * Whether a page is rendered today (FULL after a release: every page), or its current static copy is kept. A kept
 * copy is read from anilumi.in itself, where Cloudflare serves it as a static file: no render, no Worker, no cost.
 * Each render is ~0.5 s of Worker CPU; 2,000 a day would use the plan's whole monthly CPU allowance. Pure.
 */
export const dueToday = (path, day, full, daily = new Set()) => full || DAILY.test(path) || daily.has(path) || weekday(path) === day;

async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(90_000) });
      if (res.status >= 500 && i < tries) { await sleep(5000 * i); continue; }
      return res;
    } catch (err) {
      if (i >= tries) throw err;
      await sleep(5000 * i);
    }
  }
}

/** Whether a response body is a complete sitemap or sitemap index. Pure. Exported for tests. */
export const isSitemap = (body) => /^\s*<\?xml[\s\S]*<(urlset|sitemapindex)[\s>][\s\S]*<\/(urlset|sitemapindex)>\s*$/.test(body);

/** The sitemap index and every sitemap it lists, rendered fresh: [{ path, body }], index first. */
async function fetchSitemaps() {
  const one = async (path) => {
    const res = await get(`${base}/__render${path}`);
    const body = await res.text();
    if (res.status !== 200 || !isSitemap(body)) throw new Error(`sitemap ${path}: ${res.status}, not a complete sitemap`);
    return { path, body };
  };
  const index = await one("/sitemap.xml");
  const children = [...index.body.matchAll(/<sitemap><loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname);
  return [index, ...(await Promise.all(children.map(one)))];
}

function fileFor(path) {
  const clean = decodeURIComponent(path).replace(/\/+$/, "");
  return join(OUT, clean, "index.html");
}

function write(file, body) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}

async function main() {
  // The sitemap index lists one sitemap per page type. Read fresh from the app (/__render), not the public URLs:
  // those are this script's own static copies from the last run. Each is saved as a static file too (below).
  const sitemaps = await fetchSitemaps();
  const xml = sitemaps.slice(1).map((s) => s.body).join("\n");
  const paths = [...new Set(["/", ...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname)])].filter(snapshotted).slice(0, LIMIT);
  console.log(`${paths.length} pages to save (of ${(xml.match(/<loc>/g) || []).length} in the sitemap)`);

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const builds = new Map(); // x-build -> pages
  const assets = new Set();
  const tally = { saved: 0, rendered: 0, kept: 0, skipped: 0, failed: 0 };
  // Day of the week in IST (the run starts ~02:05 IST), so each page's weekly turn is a fixed day.
  const day = new Date(Date.now() + 5.5 * 3600_000).getUTCDay();
  let visitors = new Set();
  try { visitors = new Set(JSON.parse(readFileSync(new URL("../data/warm-priority.json", import.meta.url), "utf8")).visitors || []); } catch { /* none */ }
  const saved = [];
  let next = 0;
  async function worker() {
    while (next < paths.length) {
      const path = paths[next++];
      try {
        let res = null, reused = false;
        if (!dueToday(path, day, FULL, visitors)) {
          // Today's copy is the one Cloudflare already serves as a static file, if there is one.
          res = await get(`${base}${path}`);
          if (res.status === 200 && res.headers.get("x-edge-cache") === "STATIC") reused = true;
          else { await res.body?.cancel(); res = null; }
        }
        res ??= await get(`${base}/__render${path === "/" ? "/" : path}`);
        const type = res.headers.get("content-type") || "";
        if (res.status !== 200 || !type.includes("text/html")) { tally.skipped++; console.log(`skip ${res.status} ${path}`); await res.body?.cancel(); continue; }
        const html = await res.text();
        if (!html.includes("</html>")) { tally.failed++; console.log(`cut short ${path}`); continue; }
        const build = reused ? "kept" : res.headers.get("x-build") || "?";
        if (reused) tally.kept++; else { tally.rendered++; builds.set(build, (builds.get(build) || 0) + 1); }
        saved.push({ path, build, html });
        // Script and style tags name /_next/static/…; the inline React payload names its chunks static/chunks/….
        for (const [, ref] of html.matchAll(/["'(](?:\/_next\/)?(static\/[^"'()\\\s]+?\.(?:js|css|woff2?|ttf|png|svg|jpg|webp))/g)) assets.add("/_next/" + ref);
        tally.saved++;
        if (tally.saved % 200 === 0) console.log(`${tally.saved} saved`);
      } catch (err) {
        tally.failed++;
        console.log(`failed ${path}: ${err.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));

  // A release mid-run would mix builds: keep only the newest build's renders (the rest fall back to the app). Kept
  // copies carry their own build files, saved below like any page's.
  const [live] = [...builds].sort((a, b) => b[1] - a[1])[0] || ["?"];
  let written = 0;
  for (const p of saved) {
    if (p.build !== live && p.build !== "kept") continue;
    write(fileFor(p.path), p.html);
    written++;
  }
  console.log(`builds seen: ${JSON.stringify(Object.fromEntries(builds))}; wrote ${written} pages (renders from ${live})`);

  // Build files the pages name, and the fonts and images their CSS names.
  const todo = [...assets];
  const seen = new Set(todo);
  let files = 0, missing = 0;
  while (todo.length) {
    const batch = todo.splice(0, 8);
    await Promise.all(batch.map(async (ref) => {
      const res = await get(base + ref).catch(() => null);
      if (!res || res.status !== 200) { missing++; await res?.body?.cancel(); return; }
      const buf = Buffer.from(await res.arrayBuffer());
      write(join(OUT, decodeURIComponent(ref)), buf);
      files++;
      if (ref.endsWith(".css")) {
        for (const [, u] of buf.toString("utf8").matchAll(/url\((?:["']?)(\/_next\/static\/[^"')]+)/g)) if (!seen.has(u)) { seen.add(u); todo.push(u); }
      }
    }));
  }
  console.log(`${files} build files saved, ${missing} missing`);

  // The sitemaps as static files: served by Cloudflare in well under a second from anywhere, where a render took
  // 3-12 s (Dec 2026) and Bing reported timeouts. Refreshed with the pages, daily and after each release.
  for (const s of sitemaps) write(join(OUT, s.path), s.body);
  console.log(`${sitemaps.length} sitemaps saved`);

  // The app's public files (icons, fonts, robots.txt, llms.txt…), minus files the app writes per build.
  copyDir("public", OUT, new Set(["version.json", "_headers"]));
  write(join(OUT, "_headers"), HEADERS);
  write(join(OUT, "snapshot.json"), JSON.stringify({ build: live, pages: written, full: FULL, at: new Date().toISOString() }));

  console.log(JSON.stringify({ ...tally, written, live }));
  // Never ship a broken copy: below 80% of the expected pages, stop before the deploy step.
  if (written < paths.length * 0.8) {
    console.error(`::error::only ${written} of ${paths.length} pages saved; not deploying`);
    process.exit(1);
  }
}

function copyDir(from, to, skip) {
  for (const name of readdirSync(from)) {
    if (skip.has(name)) continue;
    const src = join(from, name), dst = join(to, name);
    if (statSync(src).isDirectory()) { mkdirSync(dst, { recursive: true }); copyDir(src, dst, new Set()); }
    else if (!existsSync(dst)) copyFileSync(src, dst);
  }
}

// Same headers the app sends (next.config.ts headers()), for the static copies.
const HEADERS = `/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
  Content-Security-Policy: frame-ancestors 'self'
  x-edge-cache: STATIC

/_next/static/*
  Cache-Control: public, max-age=31536000, immutable
`;

if (import.meta.url === `file://${process.argv[1]}`) main().catch((err) => { console.error(err); process.exit(1); });
