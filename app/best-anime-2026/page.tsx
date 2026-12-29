import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import JsonLd from "@/components/JsonLd";
import Faq, { type FaqItem } from "@/components/Faq";
import AnswerLead from "@/components/AnswerLead";
import JoinChannels from "@/components/JoinChannels";
import MadeBy from "@/components/MadeBy";
import { itemList } from "@/lib/ld";
import { fitTitle, fitDescription } from "@/lib/titles";
import { streamsBySlug, servicesIn } from "@/lib/streams";
import { dubBySlug } from "@/lib/hindidub";
import {
  BEST_YEAR as Y, BEST_YEAR_UPDATED, BEST_YEAR_MIN_MEMBERS, BEST_YEAR_PRIOR, SEASONS, bestSeries, bestNew, bestMovies, bestInSeason,
  mostPopular, seasonLabel, formatLabel, type Ranked,
} from "@/lib/bestyear";

export const revalidate = 86400;
const PATH = `/best-anime-${Y}`;
const TOP = 25;

const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");
const score = (t: Ranked) => (t.s / 10).toFixed(1);
const inIndia = (t: Ranked) => { const s = t.k ? streamsBySlug(t.k) : null; return s ? [...new Set(servicesIn(s, "IN").filter((v) => v.kind !== "buy").map((v) => v.service))] : []; };
const hindi = (t: Ranked) => { const d = t.k ? dubBySlug(t.k) : null; return d?.status === "available" ? d : null; };

export function generateMetadata(): Metadata {
  const top = bestSeries();
  return {
    title: fitTitle([`Best Anime of ${Y}: Top ${TOP} Ranked, Best New Anime & by Season`, `Best Anime of ${Y}: Top ${TOP} Ranked & Best New Anime`, `Best Anime of ${Y}: Top ${TOP} Ranked`, `Best Anime of ${Y}`]),
    description: fitDescription(`The best anime of ${Y}, ranked by AniList score: ${top.slice(0, 3).map((t) => t.t).join(", ")} and more. Plus the best new anime, the best of each season, the most popular, films and the ${Y} anime you can watch in Hindi.`),
    alternates: { canonical: PATH },
  };
}

function Card({ t, rank }: { t: Ranked; rank?: number }) {
  const where = inIndia(t);
  const hi = hindi(t);
  return (
    <li className="card flex gap-3 p-3">
      <span className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-bg-2">{t.i && <Image src={t.i} alt={`${t.t} poster`} fill sizes="64px" className="object-cover" />}</span>
      <div className="min-w-0 text-sm">
        <Link href={`/anime/${t.k}`} className="font-semibold text-ink hover:text-violet-2 hover:underline">{rank ? `${rank}. ` : ""}{t.t}</Link>
        {t.r && <p className="truncate text-xs text-muted">{t.r}</p>}
        <p className="mt-1 text-xs text-muted">{[formatLabel(t.f), t.se ? `${seasonLabel(t.se)} ${Y}` : null, t.f !== "MOVIE" && t.e ? `${t.e} ep` : null, t.studio, t.sq ? "sequel" : "new story", t.c === "CN" ? "Chinese" : null].filter(Boolean).join(" · ")}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">★ {score(t)}/10</span>
          <span className="rounded-full bg-white/[.06] px-2 py-0.5 text-[11px] text-ink/80">{k(t.p)} members</span>
          {hi && <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-200">🇮🇳 Hindi dub</span>}
        </p>
        <p className="mt-1.5 text-xs text-muted">{[...t.g.slice(0, 3), ...t.tags.slice(0, 2)].join(" · ")}</p>
        {where.length > 0 && <p className="mt-1 text-xs text-ink/80">In India: {where.join(", ")}</p>}
      </div>
    </li>
  );
}

/**
 * The best anime of the year (lib/bestyear.ts): one ranked list, then the cuts people search for (best new anime, best
 * of each season, most popular, films, in Hindi), all on one page so it answers every "best anime <year>" question.
 */
export default function BestAnimeOfYear() {
  const series = bestSeries();
  const top = series.slice(0, TOP);
  const fresh = bestNew();
  const films = bestMovies();
  const popular = mostPopular().filter((t) => t.f !== "MOVIE");
  const seasons = SEASONS.map((s) => ({ s, rows: bestInSeason(s) })).filter((x) => x.rows.length);
  const inHindi = series.filter((t) => hindi(t));
  const total = series.length + films.length;

  const faq: FaqItem[] = [
    ...(top[0] ? [{ q: `What is the best anime of ${Y}?`, a: `By AniList score, weighted so a high score from a few thousand people doesn't outrank one from hundreds of thousands: ${list(top.slice(0, 5).map((t, i) => `${i + 1}. ${t.t} (${score(t)})`))}.` }] : []),
    ...(fresh[0] ? [{ q: `What is the best new anime of ${Y}?`, a: `Counting only new stories (no sequel seasons): ${list(fresh.slice(0, 5).map((t) => `${t.t} (${score(t)})`))}.` }] : []),
    ...seasons.map(({ s, rows }) => ({ q: `What was the best anime of ${seasonLabel(s).toLowerCase()} ${Y}?`, a: `${list(rows.slice(0, 3).map((t) => `${t.t} (${score(t)})`))}. Every show from that season: anilumi.in/season/${Y}/${s.toLowerCase()}.` })),
    ...(popular[0] ? [{ q: `What was the most popular anime of ${Y}?`, a: `By AniList members who added it: ${list(popular.slice(0, 5).map((t) => `${t.t} (${k(t.p)})`))}.` }] : []),
    ...(inHindi.length ? [{ q: `Which ${Y} anime can I watch in Hindi?`, a: `The highest rated with an official Hindi dub: ${list(inHindi.slice(0, 6).map((t) => t.t))}. All Hindi dubbed anime: anilumi.in/hindi-dub.` }] : []),
    ...(films[0] ? [{ q: `What was the best anime movie of ${Y}?`, a: `${list(films.slice(0, 3).map((t) => `${t.t} (${score(t)})`))}.` }] : []),
    { q: "How is this ranking made?", a: `From AniList: every TV series, web series and film that started in ${Y}, scored by at least ${k(BEST_YEAR_MIN_MEMBERS)} members, with shorts and ecchi left out. Scores lean towards the year's average until about ${k(BEST_YEAR_PRIOR)} members have rated a show, so a cult favourite doesn't top the list on a few thousand votes. Shows still airing can move; we refresh it in January.` },
  ];

  return (
    <div className="container-x pb-8">
      <JsonLd data={itemList(`Best anime of ${Y}`, top.map((t) => ({ url: `/anime/${t.k}`, name: t.t })))} />
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/lists", label: "Lists" }, { href: PATH, label: `Best anime of ${Y}` }]}
        eyebrow={`🏆 ${Y} in review`}
        title={<>The best <span className="text-gradient">anime of {Y}</span></>}
        subtitle={`The ${TOP} highest-rated anime series of ${Y}, then the best new shows, the best of each season, the most popular, the films and the ones dubbed in Hindi, with where to watch in India.`}
        facts={[{ value: String(total), label: `${Y} anime rated` }, { value: String(fresh.length), label: "new stories" }, { value: String(inHindi.length), label: "in Hindi" }]}
        hue={45}
        posters={top.slice(0, 3).map((t) => t.i).filter((x): x is string => Boolean(x))}
      >
        <p className="flex flex-wrap gap-2 text-sm">
          <a href="#new" className="chip">✨ Best new anime</a>
          <a href="#seasons" className="chip">📅 By season</a>
          <a href="#popular" className="chip">🔥 Most popular</a>
          {inHindi.length > 0 && <a href="#hindi" className="chip">🇮🇳 In Hindi</a>}
          {films.length > 0 && <a href="#movies" className="chip">🎬 Movies</a>}
        </p>
      </PageHero>

      {top[0] && (
        <AnswerLead checked={BEST_YEAR_UPDATED} label="Scores as of" className="mt-8">
          The best anime of {Y} by AniList score is <strong>{top[0].t}</strong> ({score(top[0])}/10 from {k(top[0].p)} members), followed by {list(top.slice(1, 4).map((t) => t.t))}.
          {fresh[0] ? <> The best new story of the year is <strong>{fresh[0].t}</strong> ({score(fresh[0])}).</> : null}
        </AnswerLead>
      )}

      <section className="reveal mt-10" aria-labelledby="top-h">
        <h2 id="top-h" className="h-section mb-1">Top {TOP} anime of {Y}</h2>
        <p className="mb-4 text-sm text-muted">Series that started in {Y}, ranked by AniList score weighted by how many people rated them. Sequels count: {Y} was a big year for returning shows.</p>
        <ol className="grid gap-3 sm:grid-cols-2">{top.map((t, i) => <Card key={t.id} t={t} rank={i + 1} />)}</ol>
      </section>

      {fresh.length > 0 && (
        <section id="new" className="reveal mt-12 scroll-mt-24" aria-labelledby="new-h">
          <h2 id="new-h" className="h-section mb-1">✨ The best new anime of {Y}</h2>
          <p className="mb-4 text-sm text-muted">New stories only, no sequel seasons: the place to start if you want something you haven&apos;t seen.</p>
          <ol className="grid gap-3 sm:grid-cols-2">{fresh.slice(0, 12).map((t, i) => <Card key={t.id} t={t} rank={i + 1} />)}</ol>
        </section>
      )}

      <section id="seasons" className="reveal mt-12 scroll-mt-24" aria-labelledby="seasons-h">
        <h2 id="seasons-h" className="h-section mb-1">📅 The best anime of each season of {Y}</h2>
        <p className="mb-4 text-sm text-muted">The top five of each season. Every show from a season, with where to watch: follow the season link.</p>
        <div className="grid gap-6 lg:grid-cols-2">
          {seasons.map(({ s, rows }) => (
            <div key={s}>
              <h3 className="mb-2 font-semibold"><Link href={`/season/${Y}/${s.toLowerCase()}`} className="hover:text-violet-2 hover:underline">{seasonLabel(s)} {Y} →</Link></h3>
              <ol className="space-y-1.5 text-sm">
                {rows.slice(0, 5).map((t, i) => (
                  <li key={t.id} className="flex gap-2"><span className="w-5 shrink-0 text-muted">{i + 1}.</span><Link href={`/anime/${t.k}`} className="min-w-0 truncate text-ink hover:text-violet-2 hover:underline">{t.t}</Link><span className="ml-auto shrink-0 text-xs text-emerald-300">★ {score(t)}</span></li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {popular.length > 0 && (
        <section id="popular" className="reveal mt-12 scroll-mt-24" aria-labelledby="popular-h">
          <h2 id="popular-h" className="h-section mb-1">🔥 The most popular anime of {Y}</h2>
          <p className="mb-4 text-sm text-muted">Most watched rather than best rated: AniList members who added each show.</p>
          <ol className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {popular.slice(0, 20).map((t, i) => (
              <li key={t.id} className="flex gap-2"><span className="w-6 shrink-0 text-muted">{i + 1}.</span><Link href={`/anime/${t.k}`} className="min-w-0 truncate text-ink hover:text-violet-2 hover:underline">{t.t}</Link><span className="ml-auto shrink-0 text-xs text-muted">{k(t.p)}</span></li>
            ))}
          </ol>
        </section>
      )}

      {inHindi.length > 0 && (
        <section id="hindi" className="reveal mt-12 scroll-mt-24" aria-labelledby="hindi-h">
          <h2 id="hindi-h" className="h-section mb-1">🇮🇳 The best {Y} anime in Hindi</h2>
          <p className="mb-4 text-sm text-muted">{Y} shows with an official Hindi dub, best rated first. <Link href="/hindi-dub" className="text-violet hover:underline">All Hindi dubbed anime →</Link></p>
          <ol className="grid gap-3 sm:grid-cols-2">{inHindi.slice(0, 10).map((t) => <Card key={t.id} t={t} />)}</ol>
          <p className="mt-10 text-sm"><Link href="/crunchyroll-anime-awards-2027" className="font-medium text-violet hover:underline">🏆 Which of these could win at the Crunchyroll Anime Awards 2027 →</Link></p>
      <JoinChannels source="best-anime-year" className="mt-5" />
        </section>
      )}

      {films.length > 0 && (
        <section id="movies" className="reveal mt-12 scroll-mt-24" aria-labelledby="movies-h">
          <h2 id="movies-h" className="h-section mb-1">🎬 The best anime movies of {Y}</h2>
          <p className="mb-4 text-sm text-muted"><Link href="/top/movies" className="text-violet hover:underline">Top anime movies of all time →</Link></p>
          <ol className="grid gap-3 sm:grid-cols-2">{films.slice(0, 8).map((t, i) => <Card key={t.id} t={t} rank={i + 1} />)}</ol>
        </section>
      )}

      <p className="mt-10 flex flex-wrap gap-2 text-sm">
        <Link href={`/season/${Y + 1}/winter`} className="chip">Winter {Y + 1} anime</Link>
        <Link href="/upcoming-seasons" className="chip">Sequels coming soon</Link>
        <Link href="/best-anime" className="chip">Best anime of all time</Link>
        <Link href="/underrated-anime" className="chip">Underrated anime</Link>
        <Link href="/schedule" className="chip">This week&apos;s schedule</Link>
      </p>

      <Faq title={`Best anime of ${Y}: FAQ`} items={faq} />
      <MadeBy method={`Scores and member counts from AniList, refreshed ${BEST_YEAR_UPDATED}; India streaming and Hindi dubs from our own checks.`} date={BEST_YEAR_UPDATED} path={PATH} className="mt-8" />
    </div>
  );
}
