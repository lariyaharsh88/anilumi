// Static copies of another site's sitemap pages, for its front Worker (sites/<site>/wrangler.toml [assets]), the
// same idea as AniLumi's scripts/static-snapshot.mjs: Cloudflare serves a matching static file without running a
// Worker, so those page views cost no CPU. Each page is read from the app's own workers.dev address (the public
// domain answers with the static copy), saved as sites/<site>/static-out/<path>/index.html, and every build file
// it names is saved beside it, so a copy keeps working after the app deploys a new build. Pages that read the query
// string or depend on the visitor stay with the app.
// Usage: node scripts/site-snapshot.mjs <site>   (sites: SITES below; env CONC=6)
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

/** Per site: public origin (sitemap, canonical), the app's own address, and paths that stay with the app. */
export const SITES = {
  kundlijyoti: {
    site: "https://kundlijyoti.com",
    app: "https://kundlijyoti.epicindiatrips.workers.dev",
    // Widgets framed by other sites, APIs, per-visitor pages.
    dynamic: /^\/(api|embed|widget|report|settings|onboarding|chat|channel-post|\.well-known)(\/|$)/,
    headers: { "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)", "X-Frame-Options": "SAMEORIGIN" },
  },
  harshonroads: {
    site: "https://www.harshonroads.com",
    app: "https://harshonroads.epicindiatrips.workers.dev",
    // Index pages with ?page/?category filters, search-like tools, hotel booking, trips, admin.
    dynamic: /^\/(destinations|blog|long-weekends|stories|videos|guides|compare)$|^\/(admin|api|discover|hotels|trip-planner|hi\/trip-planner|trips)(\/|$)/,
    headers: { "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)", "X-Frame-Options": "SAMEORIGIN" },
  },
};

/** Whether a path of this site gets a static copy. Pure. */
export const snapshotted = (cfg, path) => !cfg.dynamic.test(path) && !/\.[a-z0-9]+$/i.test(path) && !path.includes("?");

const UA = "Site static snapshot (+https://anilumi.in)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(60_000) });
      if (res.status >= 500 && i < tries) { await res.body?.cancel(); await sleep(4000 * i); continue; }
      return res;
    } catch (err) {
      if (i >= tries) throw err;
      await sleep(4000 * i);
    }
  }
}
function write(file, body) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, body);
}

async function main(name) {
  const cfg = SITES[name];
  if (!cfg) throw new Error(`unknown site ${name}; one of ${Object.keys(SITES).join(", ")}`);
  const OUT = join("sites", name, "static-out");
  const CONC = Number(process.env.CONC) || 6;

  // Sitemap from the app (an index of sitemaps, or one list).
  const first = await (await get(`${cfg.app}/sitemap.xml`)).text();
  const kids = [...first.matchAll(/<sitemap>\s*<loc>([^<]+)<\/loc>/g)].map(([, loc]) => cfg.app + new URL(loc).pathname);
  const xml = kids.length ? (await Promise.all(kids.map((u) => get(u).then((r) => r.text())))).join("\n") : first;
  const paths = [...new Set(["/", ...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname.replace(/\/+$/, "") || "/")])].filter((p) => snapshotted(cfg, p));
  console.log(`${name}: ${paths.length} pages to save`);

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const assets = new Set();
  const tally = { saved: 0, skipped: 0, failed: 0 };
  let next = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (next < paths.length) {
      const path = paths[next++];
      try {
        const res = await get(cfg.app + path);
        const type = res.headers.get("content-type") || "";
        if (res.status !== 200 || !type.includes("text/html")) { tally.skipped++; console.log(`skip ${res.status} ${path}`); await res.body?.cancel(); continue; }
        const html = await res.text();
        if (!html.includes("</html>")) { tally.failed++; console.log(`cut short ${path}`); continue; }
        write(join(OUT, decodeURIComponent(path), "index.html"), html);
        for (const [, ref] of html.matchAll(/["'(<](?:\/_next\/)?(static\/[^"'()<>\\\s]+?\.(?:js|css|woff2?|ttf|png|svg|jpg|jpeg|webp|avif))/g)) assets.add("/_next/" + ref);
        tally.saved++;
      } catch (err) {
        tally.failed++;
        console.log(`failed ${path}: ${err.message}`);
      }
    }
  }));

  // Build files and the fonts/images their CSS names.
  const todo = [...assets], seen = new Set(todo);
  let files = 0, missing = 0;
  while (todo.length) {
    await Promise.all(todo.splice(0, 10).map(async (ref) => {
      const res = await get(cfg.app + ref).catch(() => null);
      if (!res || res.status !== 200) { missing++; await res?.body?.cancel(); return; }
      const buf = Buffer.from(await res.arrayBuffer());
      write(join(OUT, decodeURIComponent(ref)), buf);
      files++;
      if (ref.endsWith(".css")) for (const [, u] of buf.toString("utf8").matchAll(/url\(["']?(\/_next\/static\/[^"')]+)/g)) if (!seen.has(u)) { seen.add(u); todo.push(u); }
    }));
  }

  const extra = Object.entries(cfg.headers).map(([k, v]) => `  ${k}: ${v}`).join("\n");
  write(join(OUT, "_headers"), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Content-Security-Policy: frame-ancestors 'self'\n${extra}\n  x-edge-cache: STATIC\n\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
  write(join(OUT, "snapshot.json"), JSON.stringify({ site: name, pages: tally.saved, at: new Date().toISOString() }));
  console.log(JSON.stringify({ site: name, ...tally, files, missing }));
  if (tally.saved < paths.length * 0.8) {
    console.error(`::error::${name}: only ${tally.saved} of ${paths.length} pages saved; not deploying`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2]).catch((err) => { console.error(err); process.exit(1); });
