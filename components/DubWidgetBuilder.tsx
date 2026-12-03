"use client";
import { useMemo, useState } from "react";

type Option = { s: string; t: string; yes: boolean };

/** Pick a show, preview the "Is it in Hindi?" card and copy its embed code (app/embed/hindi-dub/[slug]). */
export default function DubWidgetBuilder({ options, site }: { options: Option[]; site: string }) {
  const [slug, setSlug] = useState(options[0]?.s ?? "");
  const [copied, setCopied] = useState(false);
  const pick = options.find((o) => o.s === slug) ?? options[0];
  const code = useMemo(() => pick
    ? `<iframe src="${site}/embed/hindi-dub/${pick.s}" width="360" height="132" style="border:0;max-width:100%" loading="lazy" title="Is ${pick.t.replace(/"/g, "&quot;")} in Hindi?"></iframe>\n<p style="font-size:12px;margin:4px 0 0">Hindi dub status by <a href="${site}/hindi-dub">AniLumi</a></p>`
    : "", [pick, site]);
  if (!pick) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <label htmlFor="dw-show" className="mb-1 block text-sm font-semibold text-ink">Anime</label>
        <select id="dw-show" value={slug} onChange={(e) => { setSlug(e.target.value); setCopied(false); }} className="input w-full">
          <optgroup label="Official Hindi dub">{options.filter((o) => o.yes).map((o) => <option key={o.s} value={o.s}>{o.t}</option>)}</optgroup>
          <optgroup label="No Hindi dub yet, or announced">{options.filter((o) => !o.yes).map((o) => <option key={o.s} value={o.s}>{o.t}</option>)}</optgroup>
        </select>
        <label htmlFor="dw-code" className="mb-1 mt-4 block text-sm font-semibold text-ink">Embed code</label>
        <textarea id="dw-code" readOnly value={code} rows={6} className="input w-full font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn-primary mt-2 px-4 py-2 text-sm" onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}); }}>
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold text-ink">Preview</p>
        <iframe key={pick.s} src={`/embed/hindi-dub/${pick.s}`} width={360} height={132} style={{ border: 0, maxWidth: "100%" }} loading="lazy" title={`Is ${pick.t} in Hindi?`} />
      </div>
    </div>
  );
}
