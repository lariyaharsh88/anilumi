import type { Metadata } from "next";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import Faq from "@/components/Faq";
import AnswerLead from "@/components/AnswerLead";
import JoinChannels from "@/components/JoinChannels";
import JsonLd from "@/components/JsonLd";
import MadeBy from "@/components/MadeBy";
import { itemList } from "@/lib/ld";
import { fitTitle, fitDescription } from "@/lib/titles";
import data from "@/data/netflix-anime-2027.json";

export const revalidate = 86400;

/**
 * New anime on Netflix in 2027: dated releases first, then the ones with only a month or "2027". "new anime on
 * netflix" 3.6K a month in the US (Keyword Planner, Dec 2026), and Netflix is where most Hindi dubs land in India.
 * Researched titles live in data/netflix-anime-2027.json; Hindi is "confirmed" only when the Netflix India title page
 * lists Hindi audio.
 */
type Title = { t: string; slug: string | null; kind: "series" | "season" | "film"; date: string | null; window: string; pattern: string | null; episodes: number | string | null; original: boolean; hindi: string; regional: string[]; netflixIn: string | null; note: string; source: string | null };
const D = data as { checked: string; titles: Title[] };
const YEAR = 2027;
const start = `${YEAR}-01-01`;
const fmt = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayMonth = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
/** New seasons whose earlier seasons have Hindi audio on Netflix India (title pages, checked Dec 2026). */
const EARLIER_HINDI = new Set(["sakamoto-days-season-2", "steel-ball-run-jojo-no-kimyou-na-bouken-part-2", "dungeon-meshi-season-2", "hikaru-ga-shinda-natsu-2", "blue-eye-samurai"]);
const KIND = { series: "New series", season: "New season", film: "Film" } as const;
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

function groups(today: string) {
  const dated = D.titles.filter((t) => t.date && t.date >= start).sort((a, b) => a.date!.localeCompare(b.date!));
  const running = D.titles.filter((t) => t.date && t.date < start);
  const later = D.titles.filter((t) => !t.date);
  // Lead with titles that have a Netflix India page: catalogue films announced for the US may not reach India.
  const next = dated.filter((t) => t.date! >= today && t.netflixIn);
  return { dated, running, later, next };
}

export function generateMetadata(): Metadata {
  const { dated, next } = groups(new Date().toISOString().slice(0, 10));
  const lead = next.length ? next : dated;
  return {
    title: fitTitle([`New Anime on Netflix ${YEAR}: Release Dates, ${D.titles.length} Titles & Hindi Dubs`, `New Anime on Netflix ${YEAR}: Release Dates & Hindi Dubs`, `New Anime on Netflix ${YEAR}`]),
    description: fitDescription(`Every anime coming to Netflix in ${YEAR} that's announced: ${list(lead.slice(0, 3).map((t) => `${t.t.replace(/ \(.*\)$/, "")} (${dayMonth(t.date!)})`))}, and more, with how each releases and which have Hindi audio in India.`),
    alternates: { canonical: "/netflix-anime-2027" },
  };
}

export default function NetflixAnime2027() {
  const today = new Date().toISOString().slice(0, 10);
  const { dated, running, later, next } = groups(today);
  const hindi = D.titles.filter((t) => t.hindi === "confirmed");
  const earlierHindi = D.titles.filter((t) => t.slug && EARLIER_HINDI.has(t.slug));
  const first = next[0] ?? dated.find((t) => t.netflixIn) ?? dated[0];
  const onePiece = D.titles.find((t) => t.slug === "one-piece-wit");
  const faq = [
    ...(first ? [{ q: `What new anime is coming to Netflix in ${YEAR}?`, a: `${list(dated.map((t) => `${t.t.replace(/ \(.*\)$/, "")} (${dayMonth(t.date!)})`))}, then ${list(later.slice(0, 5).map((t) => `${t.t.replace(/ \(.*\)$/, "")} (${t.window.replace(/ \(.*\)$/, "")})`))}.` }] : []),
    ...(onePiece?.date ? [{ q: "When is THE ONE PIECE (WIT Studio remake) on Netflix?", a: `On ${fmt(onePiece.date)}, all ${onePiece.episodes} episodes at once, only on Netflix. It retells the East Blue saga from the start.` }] : []),
    { q: `Which Netflix anime of ${YEAR} are in Hindi?`, a: `No ${YEAR} premiere has a confirmed Hindi dub yet: the Netflix India pages list Hindi audio only once a dub is ready. ${hindi.length ? `Right now ${list(hindi.map((t) => t.t))} have Hindi audio. ` : ""}${earlierHindi.length ? `Earlier seasons of ${list(earlierHindi.map((t) => t.t.replace(/ Season \d+| \(.*\)/g, "")))} have Hindi, so their new seasons are likely to follow.` : ""}` },
    { q: "Does Netflix India get the same anime as the US?", a: "Mostly, for Netflix originals and exclusives, which release worldwide on the same day. Older licensed catalogue titles (Blood+, the Madoka Magica films) are announced for the US first, and India isn't always included." },
  ];

  const Row = ({ t }: { t: Title }) => (
    <li className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-semibold text-ink">{t.slug ? <Link href={`/anime/${t.slug}`} className="hover:text-violet-2 hover:underline">{t.t}</Link> : t.t}</h3>
        <span className="text-sm font-semibold tabular-nums text-violet-2">{t.date ? fmt(t.date) : t.window.replace(/ \(.*\)$/, "")}</span>
      </div>
      <p className="mt-1 text-sm text-ink/85">{t.note}</p>
      <p className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        <span className="rounded-full bg-white/[.06] px-2 py-0.5 text-ink/80">{KIND[t.kind]}</span>
        {t.original && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-red-300">Netflix exclusive</span>}
        {t.pattern && <span className="rounded-full bg-white/[.06] px-2 py-0.5 text-ink/80">{/all .*at once/i.test(t.pattern) ? "All at once" : /weekly/i.test(t.pattern) ? "Weekly" : t.pattern}</span>}
        {typeof t.episodes === "number" && <span className="rounded-full bg-white/[.06] px-2 py-0.5 text-ink/80">{t.episodes} episodes</span>}
        {t.hindi === "confirmed" ? <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-300">🇮🇳 Hindi{t.regional.length ? ` + ${t.regional.join(", ")}` : ""}</span> : <span className="rounded-full bg-white/[.04] px-2 py-0.5 text-muted">Hindi: not announced</span>}
        {t.netflixIn && <a href={t.netflixIn} rel="nofollow noopener" target="_blank" className="rounded-full bg-white/[.06] px-2 py-0.5 text-ink/80 hover:text-ink">Netflix India page ↗</a>}
      </p>
    </li>
  );

  return (
    <div className="container-x pb-8">
      <JsonLd data={itemList(`New anime on Netflix in ${YEAR}`, [...dated, ...later].filter((t) => t.slug).map((t) => ({ url: `/anime/${t.slug}`, name: t.t })))} />
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/anime-on-netflix-india", label: "Netflix" }, { href: "/netflix-anime-2027", label: `${YEAR}` }]}
        eyebrow="📺 Netflix"
        title={<>New anime on <span className="text-gradient">Netflix</span> in {YEAR}</>}
        subtitle="Every announced anime premiere, new season and film coming to Netflix this year, with dates, how it releases, and whether there's Hindi audio in India."
        facts={[{ value: String(dated.length), label: "with a date" }, { value: String(later.length), label: "month or year only" }, { value: String(D.titles.filter((t) => t.original).length), label: "Netflix exclusives" }]}
        hue={0}
      >
        <p className="flex flex-wrap gap-2 text-sm"><a href="#dated" className="chip">📅 Release dates</a><a href="#later" className="chip">🗓️ Later in {YEAR}</a><a href="#hindi" className="chip">🇮🇳 Hindi</a></p>
      </PageHero>

      {first && (
        <AnswerLead checked={D.checked} className="mt-8">
          {next.length ? <>The next new anime on Netflix is <strong>{first.t.replace(/ \(.*\)$/, "")}</strong> on {dayMonth(first.date!)}.</> : null}
          {onePiece?.date && <> The big one is <strong>THE ONE PIECE</strong>, WIT Studio&apos;s remake, with all {onePiece.episodes} episodes on {dayMonth(onePiece.date)}.</>} {dated.length} titles have a date so far and {later.length} more have a month or just &quot;{YEAR}&quot;.
        </AnswerLead>
      )}

      <section id="dated" className="reveal mt-10 scroll-mt-24" aria-labelledby="dated-h">
        <h2 id="dated-h" className="h-section mb-1">Release dates</h2>
        <p className="mb-4 text-sm text-muted">In date order. Weekly shows add an episode a week from this date; &quot;all at once&quot; means the whole season drops that day.</p>
        <ol className="grid gap-3 lg:grid-cols-2">{dated.map((t) => <Row key={t.t} t={t} />)}</ol>
      </section>

      {later.length > 0 && (
        <section id="later" className="reveal mt-12 scroll-mt-24" aria-labelledby="later-h">
          <h2 id="later-h" className="h-section mb-1">Later in {YEAR}: month or year only</h2>
          <p className="mb-4 text-sm text-muted">Announced for Netflix without an exact date yet. We update this page as dates come out.</p>
          <ol className="grid gap-3 lg:grid-cols-2">{later.map((t) => <Row key={t.t} t={t} />)}</ol>
        </section>
      )}

      {running.length > 0 && (
        <section className="reveal mt-12" aria-labelledby="run-h">
          <h2 id="run-h" className="h-section mb-1">Just before {YEAR}: late 2026 releases</h2>
          <p className="mb-4 text-sm text-muted">Started on Netflix in late 2026; some are still airing into {YEAR}.</p>
          <ol className="grid gap-3 lg:grid-cols-2">{running.map((t) => <Row key={t.t} t={t} />)}</ol>
        </section>
      )}

      <section id="hindi" className="reveal mt-12 scroll-mt-24" aria-labelledby="hindi-h">
        <h2 id="hindi-h" className="h-section mb-2">🇮🇳 Which ones are in Hindi?</h2>
        <p className="text-sm text-ink/85">No {YEAR} premiere has a confirmed Hindi dub yet; Netflix India adds Hindi audio to a title&apos;s page when the dub is ready, often on day one for Netflix exclusives. {hindi.length > 0 && <>Already in Hindi: {list(hindi.map((t) => t.t))}.</>} {earlierHindi.length > 0 && <>Earlier seasons of {list(earlierHindi.map((t) => t.t.replace(/ Season \d+| \(.*\)/g, "")))} have Hindi audio, so their new seasons are the likeliest to get it.</>}</p>
        <p className="mt-3 flex flex-wrap gap-2 text-sm"><Link href="/hindi-dub/netflix" className="chip">Hindi dubbed anime on Netflix</Link><Link href="/new-dubs" className="chip">New Hindi dubs this week</Link><Link href="/anime-on-netflix-india" className="chip">All anime on Netflix India</Link></p>
      </section>

      <JoinChannels source="netflix-2027" className="mt-10" />
      <Faq title={`New anime on Netflix ${YEAR}: FAQ`} items={faq} />
      <MadeBy method="Dates from Netflix Tudum and Netflix India title pages where they exist, otherwise Anime News Network and What's on Netflix; Hindi only when the Netflix India page lists Hindi audio." date={D.checked} path="/netflix-anime-2027" className="mt-8" />
    </div>
  );
}
