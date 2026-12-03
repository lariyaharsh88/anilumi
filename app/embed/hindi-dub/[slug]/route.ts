import { dubBySlug, hindiStatus, dubPageEntry, hindiDubPath, dubDate } from "@/lib/hindidub";
import { dubbedIn } from "@/lib/regionaldub";
import { site, abs } from "@/lib/site";

export const revalidate = 86400;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const date = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * "Is it in Hindi?" card for other sites (iframe-able: /embed/* may be framed, see next.config.ts headers()).
 * Official Hindi dub with its platforms, an announced dub with its date, or "none yet" with the date it was checked,
 * plus Tamil and Telugu. Same data and rules as the dub pages (lib/hindidub.ts, lib/regionaldub.ts). The copy-paste
 * code, with a plain-text credit link outside the iframe, is on /hindi-dub/widget.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent((await params).slug);
  const d = dubBySlug(slug);
  const st = hindiStatus(slug);
  if (!d && !st) return new Response("Not found", { status: 404 });
  const title = d?.t ?? st!.t;
  const yes = d?.status === "available";
  const ta = dubbedIn("ta").find((x) => x.s === slug);
  const te = dubbedIn("te").find((x) => x.s === slug);
  const page = abs(dubPageEntry(slug) || st ? hindiDubPath(slug) : "/hindi-dub");
  const plats = yes ? [...new Set(d!.platforms.map((p) => p.name.replace(/ \(.*\)$/, "")))].slice(0, 3) : [];
  const line = yes
    ? `<div class="ok">✓ Official Hindi dub</div><div class="p">${plats.map(esc).join(" · ")}</div>`
    : st?.kind === "announced"
      ? `<div class="soon">Hindi dub announced</div><div class="p">${esc(st.service ?? "")}${st.premiere ? ` · from ${esc(date(st.premiere))}` : " · date not announced"}</div>`
      : `<div class="no">No official Hindi dub yet</div><div class="p">Checked on the platforms that carry it in India</div>`;
  const checked = st?.checked ?? d?.checked ?? null;
  const badge = (name: string, on: boolean) => `<span class="b ${on ? "on" : ""}">${name} ${on ? "✓" : "–"}</span>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Is ${esc(title)} in Hindi? – ${site.name}</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b0d13;color:#e8ecf5}
a{color:inherit;text-decoration:none}.card{display:block;padding:12px 14px;border:1px solid #242b3b;border-radius:14px;background:#161b28}
.q{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8f9ab3}.t{font-weight:700;font-size:15px;line-height:1.25;margin-top:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ok,.no,.soon{font-weight:700;font-size:14px;margin-top:8px}.ok{color:#34d399}.soon{color:#fbbf24}.no{color:#f87171}.p{font-size:12px;color:#c3cad9;margin-top:2px}
.row{display:flex;align-items:center;gap:6px;margin-top:10px;flex-wrap:wrap}.b{font-size:11px;padding:2px 8px;border-radius:999px;background:#0b0d13;color:#8f9ab3}.b.on{color:#34d399}
.by{margin-left:auto;font-size:10px;color:#8f9ab3;white-space:nowrap}.by b{color:#ff4d6d}
</style></head><body>
<a class="card" href="${esc(page)}" target="_top" rel="noopener">
<div class="q">Is it in Hindi?</div><div class="t">${esc(title)}</div>${line}
<div class="row">${badge("Tamil", Boolean(ta))}${badge("Telugu", Boolean(te))}<span class="by">${checked ? `Checked ${esc(dubDate("en", checked))} · ` : ""}<b>${site.name}</b></span></div></a>
</body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800", "X-Robots-Tag": "noindex" } });
}
