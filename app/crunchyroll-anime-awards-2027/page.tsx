import type { Metadata } from "next";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import Faq from "@/components/Faq";
import AnswerLead from "@/components/AnswerLead";
import JoinChannels from "@/components/JoinChannels";
import MadeBy from "@/components/MadeBy";
import { fitTitle, fitDescription } from "@/lib/titles";
import { bestSeries, bestNew, bestMovies, type Ranked } from "@/lib/bestyear";
import awards from "@/data/anime-awards.json";

export const revalidate = 86400;

/**
 * The Crunchyroll Anime Awards 2027: what's announced, when it usually happens, how to vote, and every past winner.
 * "crunchyroll anime awards" 1.9K a month in India, 9.9K in the award month (Keyword Planner, Dec 2026). Facts are
 * in data/anime-awards.json, each with its source; when Crunchyroll announces the 2027 dates and nominees, fill in
 * `edition2027` and the page switches from "expected" to the real dates.
 */
type Win = { category: string; winner: string; anime: string; slug: string | null; source: string };
type Edition = { edition: string; number: number; nominees: string; votingFrom: string; votingTo: string; ceremony: string; place: string; eligibility: string; votes: string; sources: string[] };
type HindiNom = { artist: string; character: string; anime: string; slug: string | null };
type Data = {
  checked: string;
  edition2027: { announced: boolean; ceremony: { date: string; place: string; source: string } | null; nominees: { date: string; source: string } | null; voting: { from: string; to: string; source: string } | null; eligibility: { from: string; to: string; source: string } | null };
  pattern: Edition[];
  categories: string[];
  categoriesSource: string[];
  winners: Record<string, Win[]>;
  india: { winners: (Win & { edition: string })[]; nominees: Record<string, { source: string; list: HindiNom[] }> };
  voting: { how: string; source: string[] };
};
const D = awards as unknown as Data;
const E = D.edition2027;
const LAST = D.pattern[0];
const fmt = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const animeHref = (slug: string | null) => (slug ? `/anime/${slug}` : null);
const HINDI_ARTIST: Record<string, string> = { "Lohit Sharma": "/hindi-voice-artist/lohit-sharma", "Abhishek Sharma": "/hindi-voice-artist/abhishek-sharma" };
const AOTY = (y: string) => D.winners[y]?.find((w) => w.category === "Anime of the Year");

/** Six per category, the way the jury shortlists: our forecast from 2026 fan scores, not the nominees. */
function forecast(): { cat: string; note: string; items: Ranked[] }[] {
  const cont = bestSeries().filter((t) => t.sq);
  return [
    { cat: "Anime of the Year", note: "Best-rated 2026 series, new or returning", items: bestSeries().slice(0, 6) },
    { cat: "Best New Series", note: "First seasons that premiered in 2026", items: bestNew().slice(0, 6) },
    { cat: "Best Continuing Series", note: "Sequels and new seasons from 2026", items: cont.slice(0, 6) },
    { cat: "Film of the Year", note: "2026 anime films", items: bestMovies().slice(0, 6) },
  ].filter((g) => g.items.length >= 3);
}

export function generateMetadata(): Metadata {
  return {
    title: fitTitle([
      E.ceremony ? `Crunchyroll Anime Awards 2027: ${short(E.ceremony.date)} Date, Nominees, How to Vote & Winners` : "Crunchyroll Anime Awards 2027: Date, Nominees, How to Vote & Past Winners",
      "Crunchyroll Anime Awards 2027: Date, Nominees & Past Winners",
      "Crunchyroll Anime Awards 2027",
    ]),
    description: fitDescription(`${E.announced ? "The 2027 Crunchyroll Anime Awards dates are out." : `Crunchyroll hasn't announced the 2027 Anime Awards yet; last year nominees and voting opened on ${short(LAST.nominees)} and the show was on ${short(LAST.ceremony)}.`} How voting works, who could be nominated from 2026, the Hindi voice category, and every winner since 2024.`),
    alternates: { canonical: "/crunchyroll-anime-awards-2027" },
  };
}

export default function AnimeAwards2027() {
  const fc = forecast();
  const years = Object.keys(D.winners).sort().reverse();
  const timeline = [
    { what: "Dates announced", when: E.announced ? "Announced" : "Expected late January 2027", last: "28 January 2026" },
    { what: "Nominees revealed and fan voting opens", when: E.nominees ? fmt(E.nominees.date) : "Expected early April 2027", last: fmt(LAST.nominees) },
    { what: "Voting closes", when: E.voting ? fmt(E.voting.to) : "Expected mid-April 2027", last: fmt(LAST.votingTo) },
    { what: "Awards ceremony (Tokyo)", when: E.ceremony ? `${fmt(E.ceremony.date)}, ${E.ceremony.place}` : "Expected late May 2027", last: `${fmt(LAST.ceremony)}, ${LAST.place.replace(", Japan", "")}` },
  ];
  const hindi = D.india.winners;
  const faq = [
    { q: "When are the Crunchyroll Anime Awards 2027?", a: E.ceremony ? `On ${fmt(E.ceremony.date)} in ${E.ceremony.place}.` : `Not announced yet (checked ${fmt(D.checked)}). The last two shows were in late May in Tokyo (${fmt(D.pattern[1].ceremony)} and ${fmt(LAST.ceremony)}), with nominees and voting in early April, so 2027 is likely to follow the same pattern.` },
    { q: "Which anime are eligible for the 2027 Anime Awards?", a: E.eligibility ? `Anime that premiered from ${fmt(E.eligibility.from)} to ${fmt(E.eligibility.to)}.` : "Not confirmed yet. Since 2025 Crunchyroll has used a January to December window (the 2026 show covered anime from 2025), so 2027 should cover anime that premiered in 2026." },
    { q: "How do I vote in the Crunchyroll Anime Awards?", a: "During the voting window, on the Anime Awards website, on Crunchyroll, and (since 2026) on MyAnimeList. You sign in with an email address or phone number and can vote once a day in every category. A judges panel picks six nominees per category; fans and judges then decide the winners together." },
    { q: "Can I vote from India?", a: "Yes. India was one of the five countries that voted most in 2026, and the show has been streamed in Hindi." },
    { q: "Is there a Hindi category?", a: `Yes, Best Anime Voice Artist Performance (Hindi), since 2025. ${hindi.map((w) => `${w.edition}: ${w.winner} (${w.anime})`).join("; ")}.` },
    ...(AOTY(years[0]) ? [{ q: `What won Anime of the Year in ${years[0]}?`, a: `${AOTY(years[0])!.winner}. Before that: ${years.slice(1).map((y) => `${AOTY(y)?.winner} (${y})`).join(", ")}.` }] : []),
  ];

  return (
    <div className="container-x pb-8">
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/lists", label: "Lists" }, { href: "/crunchyroll-anime-awards-2027", label: "Anime Awards 2027" }]}
        eyebrow="🏆 Awards"
        title={<>Crunchyroll Anime Awards <span className="text-gradient">2027</span></>}
        subtitle="The dates, how voting works, who could be nominated from 2026's anime, the Hindi voice category, and every past winner."
        facts={[
          { value: E.announced ? "Announced" : "TBA", label: "2027 date" },
          { value: LAST.votes.replace(/ \(.*\)/, "").replace(" million", "M"), label: `votes in ${LAST.edition}` },
          { value: String(D.categories.length), label: "categories" },
        ]}
        hue={45}
      >
        <p className="flex flex-wrap gap-2 text-sm">
          <a href="#dates" className="chip">📅 Dates</a><a href="#vote" className="chip">🗳️ How to vote</a><a href="#forecast" className="chip">🔮 Likely nominees</a><a href="#hindi" className="chip">🇮🇳 Hindi category</a><a href="#winners" className="chip">🏆 Past winners</a>
        </p>
      </PageHero>

      <AnswerLead checked={D.checked} className="mt-8">
        {E.announced && E.ceremony ? <>The 2027 Crunchyroll Anime Awards are on <strong>{fmt(E.ceremony.date)}</strong> in {E.ceremony.place}.</> : <>Crunchyroll <strong>hasn&apos;t announced the 2027 Anime Awards yet</strong>. Going by the last two years, expect nominees and fan voting in early April 2027 and the show in Tokyo in late May, for anime that premiered in 2026.</>}
        {AOTY(years[0]) && <> The {years[0]} Anime of the Year was <strong>{AOTY(years[0])!.winner}</strong>.</>}
      </AnswerLead>

      <section id="dates" className="reveal mt-10 scroll-mt-24" aria-labelledby="dates-h">
        <h2 id="dates-h" className="h-section mb-1">2027 dates</h2>
        <p className="mb-4 text-sm text-muted">Expected dates follow the {LAST.edition} and {D.pattern[1].edition} shows; they change to the official ones once Crunchyroll announces them.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-muted"><tr><th className="py-2 pr-4">Step</th><th className="py-2 pr-4">2027</th><th className="py-2">Last year ({LAST.edition})</th></tr></thead>
          <tbody>{timeline.map((r) => <tr key={r.what} className="border-t border-white/5"><td className="py-2 pr-4 font-medium text-ink">{r.what}</td><td className="py-2 pr-4 text-ink/85">{r.when}</td><td className="py-2 text-muted">{r.last}</td></tr>)}</tbody>
        </table></div>
        <h3 className="mt-6 font-semibold text-ink">Every edition so far</h3>
        <ul className="mt-2 space-y-1.5 text-sm text-ink/85">
          {D.pattern.map((p) => <li key={p.edition}><strong>{p.edition}</strong> ({p.number}th): voting {short(p.votingFrom)} to {short(p.votingTo)}, show {fmt(p.ceremony)}, {p.votes} votes. Eligible: {p.eligibility.replace(/ \(.*\)$/, "")}. <a href={p.sources[0]} rel="nofollow noopener" target="_blank" className="text-violet hover:underline">Source</a></li>)}
        </ul>
      </section>

      <section id="vote" className="reveal mt-12 scroll-mt-24" aria-labelledby="vote-h">
        <h2 id="vote-h" className="h-section mb-3">How to vote</h2>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink/85">
          <li>Wait for the nominees: an international judges panel picks six per category (about early April).</li>
          <li>Go to the Anime Awards site, Crunchyroll, or MyAnimeList (new in 2026) while voting is open, about two weeks.</li>
          <li>Sign in with an email address or phone number. No source says you need a paid Crunchyroll plan.</li>
          <li>Pick one nominee in each category. You can vote again every day until voting closes; your last ballot can be resubmitted in one click.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">Fans and judges decide the winners together; Crunchyroll doesn&apos;t publish the exact weighting. Voting works from India. <a href={D.voting.source[1]} rel="nofollow noopener" target="_blank" className="text-violet hover:underline">Crunchyroll&apos;s guide</a></p>
      </section>

      {fc.length > 0 && (
        <section id="forecast" className="reveal mt-12 scroll-mt-24" aria-labelledby="fc-h">
          <h2 id="fc-h" className="h-section mb-1">Who could be nominated: 2026&apos;s best-rated anime</h2>
          <p className="mb-4 text-sm text-muted">Our forecast, not the nominees: the six best-rated 2026 titles for each main category, by fan score weighted for how many rated them. See the full <Link href="/best-anime-2026" className="text-violet hover:underline">best anime of 2026</Link> ranking.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {fc.map((g) => (
              <div key={g.cat} className="card p-4">
                <h3 className="font-semibold text-ink">{g.cat} <span className="text-sm font-normal text-muted">· {g.note}</span></h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {g.items.map((t) => <li key={t.id}>{t.k ? <Link href={`/anime/${t.k}`} className="text-ink hover:text-violet-2">{t.t}</Link> : <span className="text-ink">{t.t}</span>} <span className="text-xs text-muted">★ {(t.s / 10).toFixed(1)}</span></li>)}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}

      <section id="hindi" className="reveal mt-12 scroll-mt-24" aria-labelledby="hindi-h">
        <h2 id="hindi-h" className="h-section mb-1">🇮🇳 The Hindi voice category</h2>
        <p className="mb-4 text-sm text-muted">Best Anime Voice Artist Performance (Hindi) was added in 2025, the first Hindi prize at the awards.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(D.india.nominees).sort(([a], [b]) => b.localeCompare(a)).map(([y, n]) => {
            const win = hindi.find((w) => w.edition === y);
            return (
              <div key={y} className="card p-4">
                <h3 className="font-semibold text-ink">{y} nominees</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {n.list.map((x) => {
                    const won = win?.winner.startsWith(x.artist);
                    return <li key={x.artist + x.character} className={won ? "font-semibold text-ink" : "text-ink/80"}>{won ? "🏆 " : ""}{HINDI_ARTIST[x.artist] ? <Link href={HINDI_ARTIST[x.artist]} className="hover:text-violet-2 hover:underline">{x.artist}</Link> : x.artist} as {x.character}, {animeHref(x.slug) ? <Link href={animeHref(x.slug)!} className="text-muted hover:text-violet-2">{x.anime}</Link> : <span className="text-muted">{x.anime}</span>}</li>;
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-2 text-sm"><Link href="/hindi-dub" className="chip">Hindi dubbed anime</Link><Link href="/hindi-dub/best" className="chip">Best Hindi dubbed anime</Link></p>
      </section>

      <section id="winners" className="reveal mt-12 scroll-mt-24" aria-labelledby="win-h">
        <h2 id="win-h" className="h-section mb-4">Past winners</h2>
        <div className="space-y-6">
          {years.map((y) => (
            <details key={y} open={y === years[0]} className="card p-4">
              <summary className="cursor-pointer font-semibold text-ink">{y} winners <span className="text-sm font-normal text-muted">· Anime of the Year: {AOTY(y)?.winner}</span></summary>
              <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm">
                <tbody>{[...D.winners[y], ...hindi.filter((w) => w.edition === y)].map((w) => (
                  <tr key={w.category} className="border-t border-white/5">
                    <td className="py-1.5 pr-4 text-muted">{w.category}</td>
                    <td className="py-1.5 font-medium text-ink">{w.winner === w.anime && animeHref(w.slug) ? <Link href={animeHref(w.slug)!} className="hover:text-violet-2 hover:underline">{w.winner}</Link> : <>{w.winner}{w.winner !== w.anime && <> · {animeHref(w.slug) ? <Link href={animeHref(w.slug)!} className="font-normal text-muted hover:text-violet-2">{w.anime}</Link> : <span className="font-normal text-muted">{w.anime}</span>}</>}</>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
              <p className="mt-2 text-xs text-muted"><a href={D.winners[y][0].source} rel="nofollow noopener" target="_blank" className="text-violet hover:underline">Crunchyroll&apos;s {y} winners list</a></p>
            </details>
          ))}
        </div>
      </section>

      <JoinChannels source="anime-awards-2027" className="mt-10" />
      <Faq title="Crunchyroll Anime Awards 2027: FAQ" items={faq} />
      <MadeBy method="Dates, categories and winners from Crunchyroll's own announcements and winners pages (Anime News Network and Wikipedia where Crunchyroll's pages don't say); the likely nominees are our forecast from AniList fan scores." date={D.checked} path="/crunchyroll-anime-awards-2027" className="mt-8" />
    </div>
  );
}
