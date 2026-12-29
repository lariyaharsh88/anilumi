import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import Faq from "@/components/Faq";
import JoinChannels from "@/components/JoinChannels";
import JsonLd from "@/components/JsonLd";
import MadeBy from "@/components/MadeBy";
import AnswerLead from "@/components/AnswerLead";
import { animeBySlugs, posterUrl, type Anime } from "@/lib/kitsu";
import { cheapestKind } from "@/lib/hindistats";
import { itemList } from "@/lib/ld";
import { fitTitle, fitDescription } from "@/lib/titles";
import { dubDate, dubHref, hindiDubbed, type Dub } from "@/lib/hindidub";
import { regionalFor } from "@/lib/regionaldub";
import romance from "@/data/hindi-romance.json";

export const revalidate = 86400;

/**
 * Romance anime with an official Hindi dub. "romance anime in hindi" 720 a month and "best anime to watch in hindi"
 * 1K (Keyword Planner, India, Dec 2026). The titles are picked by hand (data/hindi-romance.json): Kitsu's romance tag
 * also covers shows where love is a side thread. Only titles the Hindi list confirms are shown, best rated first.
 */
type Kind = "romcom" | "drama" | "film";
type Pick = { s: string; kind: Kind; hook: string };
type Row = Pick & { d: Dub; a: Anime | null; score: number };
const PICKS = (romance as { checked: string; titles: Pick[] }).titles;
const CHECKED = (romance as { checked: string }).checked;
const KIND: Record<Kind, { id: string; label: string; note: string }> = {
  romcom: { id: "romcom", label: "💞 Romantic comedies", note: "Light, funny, will-they-won't-they." },
  drama: { id: "drama", label: "💧 Love stories with drama", note: "Slower, more emotional, a few will make you cry." },
  film: { id: "films", label: "🎬 Romance films", note: "One sitting each." },
};

async function rows(): Promise<Row[]> {
  const dubs = new Map(hindiDubbed().map((d) => [d.s, d]));
  const picks = PICKS.filter((p) => dubs.has(p.s));
  const kitsu = await animeBySlugs(picks.map((p) => p.s)).catch(() => new Map<string, Anime>());
  return picks.map((p) => { const a = kitsu.get(p.s) ?? null; return { ...p, d: dubs.get(p.s)!, a, score: a?.rating ?? 0 }; }).sort((x, y) => y.score - x.score);
}
const where = (d: Dub) => [...new Set(d.platforms.map((p) => p.name.replace(/ \(.*\)$/, "")))].slice(0, 3).join(", ");
const score10 = (r: number) => (r / 10).toFixed(1);
const length = (r: Row) => (r.kind === "film" || r.a?.subtype === "movie" ? "Film" : r.a?.episodeCount ? `${r.a.episodeCount} episodes` : "Series");
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

export async function generateMetadata(): Promise<Metadata> {
  const all = await rows().catch(() => []);
  const y = new Date().getFullYear();
  const free = all.filter((r) => cheapestKind(r.d) === "free").length;
  return {
    title: fitTitle([`Romance Anime in Hindi (${y}): ${all.length} Official Hindi Dubbed Love Stories`, `Romance Anime in Hindi (${y}): ${all.length} Hindi Dubbed`, "Romance Anime in Hindi"]),
    description: fitDescription(`${all.length} romance anime with an official Hindi dub, best rated first: ${all.slice(0, 4).map((r) => r.d.t).join(", ")} and more. Romcoms, love-story dramas and films, with where each streams in India${free ? ` and the ${free} free ones` : ""}.`),
    alternates: { canonical: "/hindi-dub/romance" },
  };
}

export default async function RomanceInHindi() {
  const all = await rows();
  const free = all.filter((r) => cheapestKind(r.d) === "free");
  const groups = (Object.keys(KIND) as Kind[]).map((k) => ({ k, ...KIND[k], items: all.filter((r) => r.kind === k) })).filter((g) => g.items.length);
  const langs = (r: Row) => (r.a ? (["ta", "te"] as const).filter((l) => regionalFor({ id: r.a!.id, slug: r.s }, l)).map((l) => (l === "ta" ? "Tamil" : "Telugu")) : []);
  const top = all[0];
  const faq = [
    ...(top ? [{ q: "What is the best romance anime in Hindi?", a: `By fan score: ${list(all.slice(0, 5).map((r) => `${r.d.t} (${score10(r.score)}/10, ${where(r.d)})`))}.` }] : []),
    ...groups.map((g) => ({
      q: g.k === "romcom" ? "What are the best romantic comedy anime in Hindi?" : g.k === "drama" ? "Which romance anime in Hindi will make me cry?" : "Which romance anime movies are in Hindi?",
      a: `${list(g.items.slice(0, 5).map((r) => `${r.d.t} (${where(r.d)})`))}.`,
    })),
    ...(free.length ? [{ q: "Can I watch romance anime in Hindi for free?", a: `Yes, legally and free with ads: ${list(free.slice(0, 5).map((r) => `${r.d.t} (${where(r.d)})`))}.` }] : []),
    { q: "How was this list made?", a: `Every title has an official Hindi dub confirmed on the platform's own page or the licensor's announcement (our Hindi dub list, checked ${dubDate()}). The romance picks are ours: shows where love is the main story, not a side thread. Ranked by Kitsu's average fan score.` },
  ];

  const Card = ({ r, i }: { r: Row; i?: number }) => (
    <li className="card flex gap-3 p-3">
      <span className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-bg-2">{r.a && posterUrl(r.a, "small") && <Image src={posterUrl(r.a, "small")!} alt={`${r.d.t} poster`} fill sizes="64px" className="object-cover" />}</span>
      <div className="min-w-0 text-sm">
        <Link href={dubHref(r.d)} className="font-semibold text-ink hover:text-violet-2 hover:underline">{i !== undefined ? `${i + 1}. ` : ""}{r.d.t}</Link>
        <p className="mt-0.5 text-ink/85">{r.hook}</p>
        <p className="mt-1 text-xs text-muted">{[length(r), r.score ? `★ ${score10(r.score)}/10` : null, where(r.d)].filter(Boolean).join(" · ")}</p>
        <p className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
          {cheapestKind(r.d) === "free" && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">Free</span>}
          {langs(r).map((l) => <span key={l} className="rounded-full bg-white/[.06] px-2 py-0.5 text-ink/80">+ {l}</span>)}
        </p>
      </div>
    </li>
  );

  return (
    <div className="container-x pb-8">
      <JsonLd data={itemList("Romance anime in Hindi", all.map((r) => ({ url: dubHref(r.d), name: `${r.d.t} (Hindi dub)` })))} />
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/hindi-dub", label: "Hindi dubbed anime" }, { href: "/hindi-dub/romance", label: "Romance" }]}
        eyebrow="🇮🇳 Hindi dub · 💕 Romance"
        title={<>Romance anime <span className="text-gradient">in Hindi</span></>}
        subtitle="Love stories with an official Hindi dub: romantic comedies, emotional dramas and films, with where each one streams in India and which are free."
        facts={[{ value: String(all.length), label: "in Hindi" }, { value: String(free.length), label: "free to watch" }, ...groups.map((g) => ({ value: String(g.items.length), label: g.k === "romcom" ? "romcoms" : g.k === "drama" ? "dramas" : "films" }))].slice(0, 4)}
        hue={340}
        posters={all.slice(0, 3).map((r) => (r.a ? posterUrl(r.a, "medium") : null))}
      >
        <p className="flex flex-wrap gap-2 text-sm">{groups.map((g) => <a key={g.id} href={`#${g.id}`} className="chip">{g.label}</a>)}{free.length > 0 && <a href="#free" className="chip">🆓 Free</a>}</p>
      </PageHero>

      {top && (
        <AnswerLead checked={CHECKED} className="mt-8">
          The best-rated romance anime with an official Hindi dub is <strong>{top.d.t}</strong> ({score10(top.score)}/10, on {where(top.d)}), followed by {list(all.slice(1, 4).map((r) => r.d.t))}.
          {free[0] ? <> Free and legal: {list(free.slice(0, 3).map((r) => r.d.t))}.</> : null}
        </AnswerLead>
      )}

      <section className="reveal mt-10" aria-labelledby="all-h">
        <h2 id="all-h" className="h-section mb-1">All {all.length} romance anime in Hindi, best rated first</h2>
        <p className="mb-4 text-sm text-muted">Each links to its Hindi dub details: which seasons are dubbed, on which platform, and how to switch the audio.</p>
        <ol className="grid gap-3 sm:grid-cols-2">{all.map((r, i) => <Card key={r.s} r={r} i={i} />)}</ol>
      </section>

      {groups.map((g) => (
        <section key={g.id} id={g.id} className="reveal mt-12 scroll-mt-24" aria-labelledby={`${g.id}-h`}>
          <h2 id={`${g.id}-h`} className="h-section mb-1">{g.label} in Hindi</h2>
          <p className="mb-3 text-sm text-muted">{g.note}</p>
          <ol className="space-y-1.5 text-sm">
            {g.items.map((r) => (
              <li key={r.s} className="flex items-baseline justify-between gap-3">
                <Link href={dubHref(r.d)} className="min-w-0 truncate font-medium text-ink hover:text-violet-2">{r.d.t}</Link>
                <span className="shrink-0 text-xs text-muted">{length(r)} · {where(r.d)}</span>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {free.length > 0 && (
        <section id="free" className="reveal mt-12 scroll-mt-24" aria-labelledby="free-h">
          <h2 id="free-h" className="h-section mb-1">🆓 Free romance anime in Hindi</h2>
          <p className="mb-3 text-sm text-muted">Official and free with ads. <Link href="/hindi-dub/youtube" className="text-violet hover:underline">All free Hindi anime on YouTube →</Link></p>
          <ol className="grid gap-3 sm:grid-cols-2">{free.map((r) => <Card key={r.s} r={r} />)}</ol>
        </section>
      )}

      <JoinChannels source="hindi-romance" className="mt-10" />

      <p className="mt-8 flex flex-wrap gap-2 text-sm">
        <Link href="/hindi-dub/best" className="chip">🏆 Best Hindi dubbed anime</Link>
        <Link href="/hindi-dub/movies" className="chip">🎬 Anime movies in Hindi</Link>
        <Link href="/hindi-dub" className="chip">All Hindi dubbed anime</Link>
        <Link href="/genre/romance" className="chip">Best romance anime (all languages)</Link>
      </p>

      <Faq title="Romance anime in Hindi: FAQ" items={faq} />
      <MadeBy method="Hindi dubs confirmed on each platform's own page or the licensor's announcement; romance picks chosen by hand; scores are Kitsu fan averages." date={CHECKED} path="/hindi-dub/romance" className="mt-8" />
    </div>
  );
}
