import type { Metadata } from "next";
import { characterNote } from "@/lib/charnotes";
import { characterDeep } from "@/lib/chardeep";
import MadeBy from "@/components/MadeBy";
import EditorWatched from "@/components/EditorWatched";
import { authorRef } from "@/lib/author";
import { NOTES_CHECKED } from "@/lib/charnotes";
import { DEEP_CHECKED } from "@/lib/chardeep";
import CharacterDeepProfile, { deepSections, CharacterBounty, bountySection } from "@/components/CharacterDeep";
import { bountyAnswer } from "@/lib/bounties";
import CharacterCompare from "@/components/CharacterCompare";
import FamilyTree from "@/components/FamilyTree";
import { powersFor, powersPath, leadsWithForms } from "@/lib/powers";
import { familyOf } from "@/lib/family";
import { compareSets } from "@/lib/charcompare";
import SectionNav, { type NavSection } from "@/components/fx/SectionNav";
import { fitTitle, fitDescription } from "@/lib/titles";
import PushButton from "@/components/PushButton";
import { charTopic } from "@/lib/push";
import { dbEnabled } from "@/lib/db";
import Link from "@/components/Link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getCharacterBySlug, getCharacterAppearances, getCharacters, getAnimeBySlug, animePath, posterUrl, subtypeLabel, cap, type Character, type Appearance } from "@/lib/kitsu";
import { roleIn } from "@/lib/seriessnap";
import { baseTitle } from "@/lib/tmdb";
import { abs } from "@/lib/site";
import PageHero from "@/components/PageHero";
import JsonLd from "@/components/JsonLd";
import { workRef } from "@/lib/ld";
import Faq from "@/components/Faq";
import { getCast, getAniListCharacter, sameName, vaPath, type Va } from "@/lib/anilist";
import { CHARACTER_VS, vsPath, vsLinkText } from "@/lib/charvs";
import { snapFor, snapByPage, snapImage, isSnapOnly, showRanking, snapToAniList, characterTable } from "@/lib/charsnap";
import { parseKitsuBio, mergeFacts, factsTitle, ageAnswer, zodiac, aliasList, quickAnswer } from "@/lib/charfacts";
import { formatMix, yearsActive, perYear, castRank, debutAndLatest } from "@/lib/charstats";
import StatTiles from "@/components/viz/StatTiles";
import BarChart from "@/components/viz/BarChart";
import StackedBar from "@/components/viz/StackedBar";
import AdSlot from "@/components/AdSlot";
import DrawPromo from "@/components/DrawPromo";
import MerchBlock from "@/components/MerchBlock";
import CharacterNotes from "@/components/CharacterNotes";
import { birthdayFor, bdLabel, bdPath } from "@/lib/birthdays";
import { characterIndexed, robotsFor } from "@/lib/indexing";
import { excerpt } from "@/lib/excerpt";

export const revalidate = 604800;
// Render on first request, then serve from the ISR cache until revalidated.
export async function generateStaticParams() { return []; }
type Props = { params: Promise<{ slug: string }> };

/** Character, appearances, voice cast and birthday: shared by metadata and the page (fetches are cached). */
/**
 * A character Kitsu has no entry for (its casts for Spy x Family, Blue Lock, Frieren and others are empty): the page
 * is built from the AniList snapshot alone, with the show they're from as the one appearance.
 */
async function snapCharacter(slug: string): Promise<{ c: Character; apps: Appearance[] } | null> {
  const s = isSnapOnly(slug) ? snapByPage(slug) : null;
  if (!s) return null;
  const anime = await getAnimeBySlug(s.s).catch(() => null);
  // The slug was picked in the spelling people search ("suguru-geto", "sung-jin-woo"): the name that matches it leads.
  const key = (n: string) => n.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const plain = s.n.replace(/ou(?![aeiou])/gi, "o").replace(/uu/gi, "u");
  // A checked note's name wins: it has the order fans use ("Charlotte Katakuri", not AniList's "Katakuri Charlotte").
  const name = characterNote(slug)?.name ?? [s.n, plain, ...(s.al ?? [])].find((n) => key(n) === slug || slug.endsWith(`-${key(n)}`)) ?? s.n;
  const c: Character = { id: `al-${s.id}`, slug, name, nameJp: null, description: "", image: snapImage(s, "large"), otherNames: (s.al ?? []).filter((n) => n !== name) };
  return { c, apps: anime ? [{ role: roleIn(s.s, s.id) ?? "supporting", anime }] : [] };
}

async function load(slug: string) {
  const key = decodeURIComponent(slug);
  const kc = isSnapOnly(key) ? null : await getCharacterBySlug(key);
  const only = kc ? null : await snapCharacter(key);
  const c = kc ?? only?.c;
  if (!c) notFound();
  const apps = kc ? await getCharacterAppearances(c.id) : only!.apps;
  const mains = apps.filter((a) => a.role === "main");
  // The show they're known for: a TV series first (main role, then any role), most-followed first. Kishou Arima
  // is "main" only in the Jack OVA, but people know him from Tokyo Ghoul.
  const top = (xs: typeof apps) => [...xs].sort((x, y) => y.anime.userCount - x.anime.userCount)[0];
  const tv = (xs: typeof apps) => xs.filter((x) => x.anime.subtype === "TV");
  const homeApp = top(tv(mains)) || top(tv(apps)) || top(mains) || top(apps);
  const home = homeApp?.anime;
  const bday = birthdayFor(c.name, apps.map((x) => x.anime.slug));
  // Popular characters come from the monthly AniList snapshot (no live calls: AniList allows ~30 a minute);
  // everyone else falls back to live AniList, which may be missing on a bad minute.
  // The snapshot entry mapped to this Kitsu page first: Kitsu often lists a franchise's later entries instead of
  // the show the snapshot names (Demon Slayer, Jujutsu Kaisen), so matching by show alone misses them.
  const snap = snapByPage(c.slug) ?? snapFor(c.name, apps.map((x) => x.anime.slug));
  const person = (p: { id: number; n: string; i: string | null } | null): Va | null => (p ? { id: p.id, name: p.n, native: null, image: p.i } : null);
  // The rest of the cast doesn't depend on the voice lookups below: start it now, in parallel.
  const othersP = home ? getCharacters(home.id, 13) : Promise.resolve([]);
  let voiced: { character: { id: number }; jp: Va | null; en: Va | null } | undefined;
  let al, cast = null, ranking: { id: number; name: string; favourites: number }[] = [], rankShow: string | null = null;
  if (snap) {
    voiced = { character: { id: snap.id }, jp: person(snap.jp), en: person(snap.en) };
    al = snapToAniList(snap);
    ranking = showRanking(snap).map((x) => ({ id: x.id, name: x.n, favourites: x.f }));
    rankShow = snap.t;
  } else {
    cast = home ? await getCast(home.id, 25) : null;
    const jpKey = (s: string | null | undefined) => (s || "").replace(/[\s・·=＝]/g, "");
    voiced = cast?.entries.find((e) => sameName(e.character.name, c.name) || (c.nameJp && jpKey(e.character.native) === jpKey(c.nameJp)));
    al = voiced ? await getAniListCharacter(voiced.character.id) : null;
    ranking = (cast?.entries || []).map((e) => e.character);
    rankShow = home?.title ?? null;
  }
  const others = await othersP;
  const { facts: kitsuFacts, bio } = parseKitsuBio(c.description);
  const facts = mergeFacts(al, kitsuFacts);
  // The birthday snapshot links to a date page; fall back to it when neither source lists a birthday.
  if (bday && !facts.some((f) => f.key === "birthday")) facts.splice(facts.findIndex((f) => f.key !== "age") < 0 ? facts.length : facts.findIndex((f) => f.key !== "age"), 0, { key: "birthday", label: "Birthday", value: bdLabel(bday.m, bday.d) });
  const fact = (k: string) => facts.find((f) => f.key === k)?.value;
  const ranked = castRank(ranking, voiced?.character.id);
  const aliases = aliasList(c.name, c.nameJp, c.otherNames, snap?.al);
  const born = bday ? { m: bday.m, d: bday.d } : al?.dateOfBirth?.month && al.dateOfBirth.day ? { m: al.dateOfBirth.month, d: al.dateOfBirth.day } : null;
  const sign = born ? zodiac(born.m, born.d) : null;
  const span = debutAndLatest(apps);
  // Their series' character table (ages and heights), when the snapshot has enough of the cast.
  const table = snap ? characterTable(snap.s) : null;
  const tableShow = snap && table ? { slug: snap.s, title: snap.t, me: snap.id } : null;
  // Only a one-word nickname that isn't part of the name goes in the title: "Nate River "Near"", "Touka Kirishima "Rabbit"".
  // Kitsu's list only: AniList's alternatives are mostly spellings ("Ryuu" for Ryuk).
  // With checked notes, only a nickname the notes mention: Kitsu's list also holds other countries' names ("Ondine", Misty's French name).
  const noted = characterNote(c.slug);
  const nick = (c.otherNames || []).find((x) => /^[\p{L}'-]{2,12}$/u.test(x) && !c.name.toLowerCase().includes(x.toLowerCase()) && (!noted || [noted.name, noted.about ?? "", noted.notes ?? "", noted.role ?? ""].join(" ").includes(x))) ?? null;
  // The show's English title for the snippet ("from Demon Slayer", not "Kimetsu no Yaiba"): what people type. Kitsu
  // sometimes has no main show for a character, so the snapshot's show stands in.
  const showAnime = home ?? (snap ? await getAnimeBySlug(snap.s).catch(() => null) : null);
  const showName = showAnime ? baseTitle(showAnime.titleEn && showAnime.titleEn.length <= 45 ? showAnime.titleEn : showAnime.title) : rankShow;
  return { c, apps, mains, home, homeApp, voiced, bday, facts, fact, bio, al, ranked, rankShow, showName, snapped: Boolean(snap), others: others.filter((o) => o.id !== c.id).slice(0, 12), aliases, sign, span, nick, table, tableShow, spellings: snap?.al ?? [] };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { c, home, voiced, facts, fact, bio, aliases, nick, spellings, showName } = await load(slug);
  const latinAliases = aliases.filter((x) => /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}]+$/u.test(x));
  // The checked name from the notes when there is one ("Monkey D. Luffy", not AniList's "Luffy Monkey D."), in the
  // spelling people search when AniList lists it ("Satoru Gojo" for "Satoru Gojou": "gojo height" is 5.4K a month).
  const base = characterNote(c.slug)?.name ?? c.name;
  const plain = base.replace(/ou(?![aeiou])/gi, "o").replace(/uu/gi, "u");
  const name = plain !== base && spellings.some((s) => s.toLowerCase() === plain.toLowerCase()) ? plain : base;
  // Our own words first; the shared database biography only where we have none (those pages aren't indexed).
  const about = characterNote(c.slug)?.about ?? bio;
  // Searchers want quick facts (age, height, birthday, voice actor), so the title and snippet lead with them.
  const what = factsTitle(facts.map((f) => f.key), Boolean(voiced?.jp));
  const brief = [fact("age") && `age ${fact("age")}`, fact("height") && `${fact("height")} tall`, fact("birthday") && `birthday ${fact("birthday")}`].filter(Boolean).join(", ");
  const lead = [
    showName && `${name} from ${showName}${brief ? `: ${brief}` : ""}.`,
    voiced?.jp && `Voiced by ${voiced.jp.name} (Japanese)${voiced.en ? ` and ${voiced.en.name} (English)` : ""}.`,
    // Latin-script names only in the snippet: Kitsu's lists mix in Japanese and Korean, sometimes with broken characters.
    latinAliases.length > 0 && `Also known as ${latinAliases.slice(0, 2).join(" and ")}.`,
  ].filter(Boolean).join(" ");
  return {
    // Most informative title that fits a search result (lib/titles.ts): the name and the searched facts first.
    title: fitTitle([
      // The show's English name, as in the snippet ("Igris (Solo Leveling)", not "Ore dake Level Up na Ken").
      `${name}${nick ? ` "${nick}"` : ""}${home ? ` (${showName ?? home.title})` : ""}: ${what || "Character Profile & Appearances"}`,
      home && `${name} (${showName ?? home.title}): ${what || "Character Profile"}`,
      `${name}: ${what || "Character Profile & Appearances"}`,
      what.includes("Voice Actor") && `${name}: ${what.replace(/,? ?(& )?Voice Actor$/, "").replace(/, ([^,]+)$/, " & $1")}`,
      `${name}: Age, Birthday & More`,
    ]),
    description: fitDescription(((lead ? `${lead} ` : "") + (about ? about.slice(0, 120).replace(/\s+\S*$/, "") + "…" : `Every anime ${name} appears in.`)).slice(0, 300)),
    alternates: { canonical: `/character/${c.slug}` },
    robots: robotsFor(characterIndexed(c.slug)),
  };
}

const vsFor = (slug: string) => CHARACTER_VS.filter((v) => v.a === slug || v.b === slug);

export default async function CharacterPage({ params }: Props) {
  const { slug } = await params;
  const { c, apps, mains, home, homeApp, voiced, bday, facts, fact, bio, al, ranked, rankShow, snapped, others, aliases, spellings, sign, span: firsts, table, tableShow } = await load(slug);
  const note = characterNote(c.slug);
  const deep = characterDeep(c.slug);
  // Our own research on the page (notes, bio, profile): who checked it, when, and against what.
  const checked = deep ? DEEP_CHECKED : note ? NOTES_CHECKED : null;
  const sources = [...new Set([...(note?.sources ?? []), ...(deep?.sources ?? [])])];
  const compare = compareSets(c.slug);
  // The checked name in the FAQ ("Monkey D. Luffy", "Tanjiro Kamado"), as in the title and the bio heading.
  const nm = note?.name ?? c.name;
  // One name everywhere a reader or search engine sees it, the same as the title: the checked name, in the spelling
  // people search when AniList lists it. The H1 said "Luffy Monkey D." (AniList's order) under a title saying
  // "Monkey D. Luffy" (Nov 2026). Lookups (birthday, cast, snapshot) keep using c.name.
  const plainNm = nm.replace(/ou(?![aeiou])/gi, "o").replace(/uu/gi, "u");
  const shown = plainNm !== nm && spellings.some((x) => x.toLowerCase() === plainNm.toLowerCase()) ? plainNm : nm;
  const later = (deep?.ages ?? []).slice(1);
  const laterAges = later.length ? `${later.some((x) => x.spoiler) ? "Spoiler: " : ""}${later.map((x) => `${x.when.replace(/^./, (ch) => ch.toLowerCase())}, ${x.age}`).join("; ")}.` : "";
  const family = familyOf(c.slug);
  const navSections: NavSection[] = [
    ...(note?.about ? [{ id: "who", label: "About" }] : []),
    { id: "facts", label: "Facts" },
    ...(family ? [{ id: "family", label: "Family" }] : []),
    ...bountySection(c.slug),
    ...deepSections(c.slug),
    ...(compare ? [{ id: "compare", label: "Compare" }] : []),
    ...(apps.length ? [{ id: "appearances", label: "Appearances" }] : []),
    { id: "faq", label: "FAQ" },
  ];
  const span = yearsActive(apps);
  const answer = quickAnswer({
    name: shown, gender: fact("gender"), role: home ? (homeApp?.role === "main" ? "main" : "supporting") : null, anime: home?.title,
    age: fact("age"), height: fact("height"), birthday: fact("birthday"), sign, jp: voiced?.jp?.name, en: voiced?.en?.name,
  });
  // Height next to the rest of the cast: the 12 tallest with a known height, always including this character.
  const tall = (table || []).filter((r) => r.cm).sort((a, b) => b.cm! - a.cm!);
  const meAt = tableShow ? tall.findIndex((r) => r.c.id === tableShow.me) : -1;
  const heightBars = meAt < 0 || tall.length < 3 ? [] : [...tall.slice(0, 12), ...(meAt >= 12 ? [tall[meAt]] : [])];
  const appLabel = (x: { anime: { title: string; startDate: string | null } }) => `${x.anime.title}${x.anime.startDate ? ` (${x.anime.startDate.slice(0, 4)})` : ""}`;
  const formats = formatMix(apps);
  const years = perYear(apps);
  const favs = al?.favourites || 0;
  // Top 8 of the show's cast by favourites, always including this character.
  const loved = ranked ? [...ranked.sorted.slice(0, 8), ...(ranked.rank > 8 ? [ranked.sorted[ranked.rank - 1]] : [])] : [];
  const stats = [
    ...(favs ? [{ label: "Favourites on AniList", value: favs.toLocaleString("en-US"), sub: "fans who marked them a favourite" }] : []),
    ...(ranked && rankShow ? [{ label: `Rank in ${rankShow}`, value: `#${ranked.rank}`, sub: snapped ? "among its characters, by favourites" : `of ${ranked.of} characters, by favourites` }] : []),
    ...(apps.length ? [{ label: "Appearances", value: String(apps.length), sub: `${mains.length} as a main character` }] : []),
    ...(span ? [{ label: "On screen", value: span.from === span.to ? String(span.from) : `${span.from}–${span.to}`, sub: span.to > span.from ? `${span.to - span.from + 1} years` : "one year", still: true }] : []),
  ];
  const voices = voiced ? [voiced.jp && { va: voiced.jp, lang: "Japanese" }, voiced.en && { va: voiced.en, lang: "English dub" }].filter((x): x is NonNullable<typeof x> => Boolean(x)) : [];
  const alternateName = [...new Set([c.nameJp, ...(c.name !== shown ? [c.name] : []), ...aliases].filter((x): x is string => Boolean(x) && x !== shown))];
  const gender = fact("gender");
  // A fictional person: described by the works it appears in (subjectOf), never with real-world facts like birthDate.
  const ld = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${abs(`/character/${c.slug}`)}#character`,
    name: shown,
    alternateName: alternateName.length ? alternateName : undefined,
    image: c.image || undefined,
    description: note?.about ? excerpt(note.about, 300) : excerpt(bio, 300) || undefined,
    url: abs(`/character/${c.slug}`),
    mainEntityOfPage: abs(`/character/${c.slug}`),
    gender: gender && /^(male|female)$/i.test(gender) ? cap(gender.toLowerCase()) : undefined,
    subjectOf: apps.length ? apps.slice(0, 6).map((x) => workRef(x.anime)) : undefined,
    sameAs: voiced?.character.id ? [`https://anilist.co/character/${voiced.character.id}`] : undefined,
  };
  return (
    <article className="container-x pb-8">
      <JsonLd data={ld} />
      {checked && (
        <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", url: abs(`/character/${c.slug}`), mainEntity: { "@id": `${abs(`/character/${c.slug}`)}#character` }, author: authorRef(), dateModified: checked, citation: sources.slice(0, 8) }} />
      )}
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, ...(home ? [{ href: animePath(home), label: home.title }] : []), { href: `/character/${c.slug}`, label: shown }]}
        eyebrow={homeApp?.role === "main" ? "Main character" : "Character"}
        title={<>{shown}{c.nameJp && <span className="mt-1 block text-lg font-semibold text-ink/60 sm:text-xl">{c.nameJp}</span>}</>}
        subtitle={home ? <>{homeApp?.role === "main" ? "Main character in" : "Appears in"} <Link href={animePath(home)} className="font-semibold text-violet-2 hover:underline">{home.title}</Link>{apps.length > 1 ? ` and ${apps.length - 1} more` : ""}.</> : undefined}
        // The facts people search first (age, height, birthday), then how much of the franchise they're in.
        facts={[
          ...(fact("age") ? [{ value: String(fact("age")).replace(/-$/, "+"), label: "age" }] : []),
          ...(fact("height") ? [{ value: String(fact("height")).replace(/\s*\(.*\)$/, ""), label: "height" }] : []),
          ...(bday ? [{ value: bdLabel(bday.m, bday.d), label: "birthday" }] : []),
          ...(apps.length ? [{ value: String(apps.length), label: apps.length === 1 ? "appearance" : "appearances" }] : []),
        ].slice(0, 4)}
        hue={300}
        backdrop={home?.cover?.large || null}
        posters={[c.image]}
      >
        {c.image && (
          <div className="relative -mt-1 aspect-[5/6] w-36 overflow-hidden rounded-2xl border border-white/15 shadow-2xl lg:hidden">
            <Image src={c.image} alt={home ? `${shown} from ${home.title}` : shown} fill sizes="144px" className="object-cover" priority />
          </div>
        )}
      </PageHero>
      {answer && (
        <section className="reveal mt-8 rounded-2xl border-2 border-violet/40 bg-violet/[.06] p-4 sm:p-5" aria-labelledby="answer-h">
          <h2 id="answer-h" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-violet-2"><span aria-hidden>⚡</span> {shown} at a glance</h2>
          <p className="mt-2 text-base leading-7 text-ink sm:text-lg">{answer}</p>
          {aliases.length > 0 && <p className="mt-2 text-sm text-muted">Also known as {aliases.map((x, i) => <span key={x}>{i ? ", " : ""}<strong className="font-semibold text-ink/85">{x}</strong></span>)}.</p>}
        </section>
      )}
      {home && <EditorWatched anime={home} className="mt-4" />}
      {checked && <MadeBy className="mt-3" date={checked} method="Age, height, birthday and voice cast come from AniList and Kitsu; the bio, story notes and profile are written by AniLumi and every fact is checked against two sources, listed at the end of the page." />}
      <SectionNav sections={navSections} />
      {note?.about && (
        <section id="who" data-section className="card reveal mt-5 p-5 sm:p-6" aria-labelledby="bio-h">
          <h2 id="bio-h" className="h-section mb-2">Who is {shown}?</h2>
          <p className="prose-anime">{note.about}</p>
          <p className="mt-2 text-xs text-muted">Written by AniLumi, spoiler-free, checked against {note.sources.length} sources. <Link href="/how-we-check" className="underline">How we check</Link></p>
        </section>
      )}
      <div id="facts" data-section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-start">
        <section className="card reveal p-5" aria-labelledby="facts-h">
          <h2 id="facts-h" className="text-xs font-semibold uppercase tracking-wider text-muted">{shown}: quick facts</h2>
          <dl className="mt-3 divide-y divide-line/60 text-sm">
            {home && <div className="flex justify-between gap-4 py-2"><dt className="text-muted">Anime</dt><dd className="text-right font-medium"><Link href={animePath(home)} className="text-violet hover:underline">{home.title}</Link></dd></div>}
            {home && <div className="flex justify-between gap-4 py-2"><dt className="text-muted">Role</dt><dd className="text-right font-medium">{homeApp?.role === "main" ? "Main character" : "Supporting character"}</dd></div>}
            {facts.map((f) => (
              <div key={f.key} className="flex justify-between gap-4 py-2">
                <dt className="shrink-0 text-muted">{f.label}</dt>
                <dd className="text-right font-medium">{f.key === "birthday" && bday ? <Link href={bdPath(bday.m, bday.d)} className="text-violet hover:underline">{f.value}</Link> : f.key === "blood" && /^(a|b|o|ab)$/i.test(f.value.trim()) ? <Link href={`/characters/blood-type/${f.value.trim().toLowerCase()}`} className="text-violet hover:underline">{f.value}</Link> : f.value}</dd>
              </div>
            ))}
            {sign && <div className="flex justify-between gap-4 py-2"><dt className="text-muted">Zodiac sign</dt><dd className="text-right font-medium">{sign}</dd></div>}
            {aliases.length > 0 && <div className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-muted">Also known as</dt><dd className="text-right font-medium">{aliases.join(", ")}</dd></div>}
            {firsts && <div className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-muted">First appearance</dt><dd className="text-right font-medium"><Link href={animePath(firsts.first.anime)} className="text-violet hover:underline">{appLabel(firsts.first)}</Link></dd></div>}
            {firsts?.latest && <div className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-muted">Latest appearance</dt><dd className="text-right font-medium"><Link href={animePath(firsts.latest.anime)} className="text-violet hover:underline">{appLabel(firsts.latest)}</Link></dd></div>}
            {c.nameJp && <div className="flex justify-between gap-4 py-2"><dt className="text-muted">Japanese name</dt><dd className="text-right font-medium">{c.nameJp}</dd></div>}
            {voices.map(({ va, lang }) => (
              <div key={va.id} className="flex items-center justify-between gap-4 py-2">
                <dt className="text-muted">{lang === "Japanese" ? "Japanese voice" : "English voice"}</dt>
                <dd><Link href={vaPath(va)} className="group flex items-center gap-2 font-medium text-violet hover:underline"><span className="relative h-7 w-7 overflow-hidden rounded-full bg-bg-2">{va.image && <Image src={va.image} alt={va.name} fill sizes="28px" className="object-cover" />}</span>{va.name}</Link></dd>
              </div>
            ))}
          </dl>
          {bday && dbEnabled() && <PushButton className="mt-3" topic={charTopic(bday.id)} source="character-birthday" label={`Remind me on ${shown}'s birthday`} onLabel="Birthday reminder on" />}
          <p className="mt-3 flex flex-wrap gap-2 text-sm">
            {bday && <Link href={bdPath(bday.m, bday.d)} className="chip">🎂 Everyone born on {bdLabel(bday.m, bday.d)}</Link>}
            {home && <Link href={`${animePath(home)}/cast`} className="chip">Full {home.title} cast</Link>}
            {tableShow && <Link href={`/anime/${tableShow.slug}/characters`} className="chip">📏 {tableShow.title} ages &amp; heights</Link>}
            <Link href="/characters" className="chip">👤 Most popular characters</Link>
          </p>
        </section>
        <CharacterNotes slug={c.slug} show={home ? { slug: home.slug, title: home.title, titleEn: home.titleEn } : null} />
        {/* No section at all when there's nothing to say: snapshot-only pages have no Kitsu biography to quote. */}
        {!note?.about && bio && (
        <section className="card reveal p-5 sm:p-6" aria-labelledby="bio-h">
            <h2 id="bio-h" className="h-section mb-2">Who is {shown}?</h2>
            <p className="prose-anime whitespace-pre-line">{excerpt(bio, 520)}</p>
            {bio && <p className="mt-2 text-xs text-muted">Biography excerpt via <a href={home ? `https://kitsu.app/anime/${home.slug}/characters` : "https://kitsu.app"} target="_blank" rel="noopener nofollow" className="underline">Kitsu</a>.</p>}
          </section>
        )}
      </div>
      {family && (
        <section id="family" data-section className="reveal pt-10" aria-labelledby="family-h">
          <h2 id="family-h" className="h-section mb-3"><span aria-hidden className="mr-2">🌳</span>{shown}&apos;s family tree</h2>
          <FamilyTree slug={c.slug} name={shown} image={c.image} />
        </section>
      )}
      {powersFor(c.slug) && (
        <p className="reveal mt-8"><Link href={powersPath(c.slug)} className="card inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-ink hover:border-white/20">⚡ {leadsWithForms(powersFor(c.slug)!) ? `All ${powersFor(c.slug)!.short ?? shown} ${(powersFor(c.slug)!.formsWord ?? "transformations").toLowerCase()} in order` : `${powersFor(c.slug)!.short ?? shown}'s powers explained`} →</Link></p>
      )}
      <CharacterBounty slug={c.slug} name={shown} />
      <CharacterDeepProfile slug={c.slug} name={shown} />
      {compare && (
        <section id="compare" data-section className="reveal pt-10" aria-labelledby="compare-h">
          <h2 id="compare-h" className="h-section mb-1"><span aria-hidden className="mr-2">⚖️</span>{shown} compared with similar characters</h2>
          <p className="mb-4 text-sm text-muted">Side by side with {compare.sameSeries.length ? "the most-loved characters of the same series" : ""}{compare.sameSeries.length && compare.similar.length ? " and " : ""}{compare.similar.length ? "the leads of anime fans recommend alongside it" : ""}. Tick who to include and sort the table.</p>
          <CharacterCompare {...compare} />
          {vsFor(c.slug).map((v) => <p key={v.slug} className="mt-3 text-sm"><Link href={vsPath(v)} className="font-semibold text-accent-2 hover:underline">{vsLinkText(v)}</Link></p>)}
        </section>
      )}
      {stats.length >= 2 && (
        <section id="numbers" data-section className="reveal mt-10" aria-labelledby="numbers-h">
          <h2 id="numbers-h" className="h-section mb-3">{shown} in numbers</h2>
          <StatTiles stats={stats} />
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {loved.length >= 3 && rankShow && (
              <BarChart
                orientation="bar"
                title={`Most-loved characters in ${rankShow}`}
                subtitle="AniList favourites"
                valueHeading="Favourites"
                highlightKey={String(voiced!.character.id)}
                labelKeys={[String(voiced!.character.id)]}
                data={loved.map((x) => ({ key: String(x.id), label: x.name, value: x.favourites, display: x.favourites.toLocaleString("en-US") }))}
              />
            )}
            <div className="space-y-3">
              {formats.length > 1 && <StackedBar title="Appearances by format" subtitle={`${apps.length} titles in total`} segments={formats} unit="titles" />}
              {years.length >= 3 && <BarChart title="Appearances per year" subtitle={years[0].label.endsWith("s") ? "Grouped by five years" : "New titles featuring them"} valueHeading="Titles" integer height={140} data={years.map((y) => ({ ...y, display: `${y.value} ${y.value === 1 ? "title" : "titles"}` }))} />}
            </div>
          </div>
        </section>
      )}

      {heightBars.length > 0 && tableShow && (
        <section className="reveal mt-10" aria-labelledby="height-h">
          <h2 id="height-h" className="h-section mb-3">How tall is {shown}?</h2>
          <BarChart
            orientation="bar"
            title={`${shown} next to the ${tableShow.title} cast`}
            subtitle={`Height in cm, tallest first. ${shown} is ${tall[meAt].cm} cm: #${meAt + 1} of ${tall.length} with a listed height.`}
            valueHeading="Height (cm)"
            highlightKey={String(tableShow.me)}
            labelKeys={[String(tableShow.me), String(tall[0].c.id)]}
            data={heightBars.map((r) => ({ key: String(r.c.id), label: r.c.n, value: r.cm!, display: `${r.cm} cm` }))}
          />
          <p className="mt-2 text-sm"><Link href={`/anime/${tableShow.slug}/characters`} className="text-violet hover:underline">Every {tableShow.title} character&apos;s age, height and birthday →</Link></p>
        </section>
      )}

      {/* Fans looking a character up are the likeliest to want their figure. */}
      <MerchBlock name={shown} show={home?.title} source="character" className="reveal mt-10" />
      <DrawPromo name={shown} source="character" className="reveal mt-6" />
      <AdSlot slot="character-mid" />
      {apps.length > 0 && (
        <section id="appearances" data-section className="mt-10">
          <h2 className="h-section mb-3">Appearances</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {apps.map(({ role, anime }) => (
              <li key={anime.id}>
                <Link href={animePath(anime)} className="card flex gap-3 p-3 transition hover:border-violet">
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-md bg-bg-2">{posterUrl(anime, "tiny") && <Image src={posterUrl(anime, "tiny")!} alt={`${anime.title} poster`} fill sizes="56px" className="object-cover" />}</div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-semibold">{anime.title}</p>
                    <p className="text-xs text-muted">{subtypeLabel(anime.subtype)}{anime.startDate ? ` · ${anime.startDate.slice(0, 4)}` : ""} · <span className="uppercase">{role}</span></p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {home && others.length > 0 && (
        <section className="mt-10" aria-labelledby="others-h">
          <h2 id="others-h" className="h-section mb-3">More characters from {home.title}</h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/character/${o.slug}`} className="group block">
                  <span className="relative block aspect-[5/6] overflow-hidden rounded-xl border border-line bg-bg-2">{o.image && <Image src={o.image} alt={o.name} fill sizes="(max-width:640px) 33vw, 160px" className="object-cover transition duration-500 group-hover:scale-105" />}</span>
                  <span className="mt-1.5 block truncate text-sm font-semibold text-ink group-hover:text-violet-2">{o.name}</span>
                  <span className="block text-xs capitalize text-muted">{o.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sources.length > 0 && (
        <details className="card mt-10 p-4 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">Sources for this page ({sources.length})</summary>
          <ul className="mt-2 space-y-1">
            {sources.map((u) => <li key={u} className="truncate"><a href={u} target="_blank" rel="noopener nofollow" className="text-violet hover:underline">{u.replace(/^https?:\/\/(www\.)?/, "")}</a></li>)}
          </ul>
        </details>
      )}
      <div id="faq" data-section><Faq
        title={`${shown} FAQ`}
        items={[
          { q: `What anime is ${nm} from?`, a: home ? `${nm} is ${homeApp?.role === "main" ? "a main character" : "a character"} in ${home.title}${apps.length > 1 ? ` and appears in ${apps.length} titles in total, including ${apps.filter((x) => x.anime.id !== home.id).slice(0, 2).map((x) => x.anime.title).join(" and ")}` : ""}.` : `${nm}'s appearances have not been catalogued yet.` },
          // Later ages from the deep profile too ("how old is Luffy" wants 19 after the timeskip, not just 17).
          ...(fact("age") ? [{ q: `How old is ${nm}?`, a: `${ageAnswer(nm, fact("age")!)}${laterAges ? ` ${laterAges}` : ""}` }] : []),
          ...(fact("height") ? [{ q: `How tall is ${nm}?`, a: `${nm} is ${fact("height")} tall.` }] : []),
          ...(bday ? [{ q: `When is ${nm}'s birthday?`, a: `${nm}'s birthday is ${bdLabel(bday.m, bday.d)}. See every anime character born on ${bdLabel(bday.m, bday.d)} on AniLumi's birthday page.` }] : fact("birthday") ? [{ q: `When is ${nm}'s birthday?`, a: `${nm}'s birthday is ${fact("birthday")}.` }] : []),
          ...(voiced?.jp ? [{ q: `Who voices ${nm}?`, a: `${nm} is voiced by ${voiced.jp.name} in Japanese${voiced.en ? ` and by ${voiced.en.name} in the English dub` : ""}${note?.hindiVoice ? `, and by ${note.hindiVoice.name} in the Hindi dub (${note.hindiVoice.dub})` : ""}.` }] : []),
          ...(note?.hindiVoice && !voiced?.jp ? [{ q: `Who voices ${nm} in Hindi?`, a: `${note.hindiVoice.name} voices ${nm} in the Hindi dub (${note.hindiVoice.dub}).` }] : []),
          ...(note?.abilities ? [{ q: `What are ${nm}'s powers and abilities?`, a: note.abilities }] : []),
          ...(deep ? [
            { q: `What are ${nm}'s best qualities?`, a: deep.qualities.map((q) => `${q.trait}: ${q.detail}`).join(" ") },
            { q: `What can we learn from ${nm}?`, a: deep.lessons.map((l) => l.lesson).join(" ") },
            { q: `What is ${nm}'s backstory?`, a: `Spoiler: ${deep.backstory}` },
          ] : []),
          ...(deep?.latest ? [{ q: deep.latest.q, a: `${deep.latest.spoiler ? "Spoiler: " : ""}${deep.latest.answer}` }] : []),
          ...(bountyAnswer(c.slug) ? [{ q: `What is ${nm}'s bounty?`, a: bountyAnswer(c.slug)! }] : []),
          ...(deep?.strength ? [{ q: `How strong is ${nm}?`, a: `${deep.strength.spoiler ? "Spoiler: " : ""}${deep.strength.rank}. ${deep.strength.summary}` }] : []),
          ...(deep?.fights?.some((f) => !f.spoiler) ? [{ q: `What are ${nm}'s best fights?`, a: deep.fights.filter((f) => !f.spoiler).map((f) => `${f.title}${f.episode ? ` (episode ${f.episode})` : ""}`).join(", ") + "." }] : []),
          ...(note?.fate ? [{ q: `Does ${nm} die?`, a: `Spoiler: ${note.fate.status === "alive" ? "no." : note.fate.status === "dies" ? "yes." : note.fate.status === "revived" ? "yes, but not for good." : "it's unclear."} ${note.fate.detail} (As of the ${note.fate.basis}.)` }] : []),
          // "Sakura Haruno" → "What is Sakura's full name?"; skipped for "Monkey D. Luffy" style names, whose first word isn't the given name.
          ...(nm.split(" ").length === 2 ? [{ q: `What is ${nm.split(" ")[0]}'s full name?`, a: `${nm.split(" ")[0]}'s full name is ${nm}${c.nameJp ? ` (${c.nameJp} in Japanese)` : ""}.${aliases.length ? ` ${nm} is also known as ${aliases.join(", ")}.` : ""}` }] : []),
          ...(aliases.length && nm.split(" ").length !== 2 ? [{ q: `What else is ${nm} called?`, a: `${nm} is also known as ${aliases.join(", ")}.` }] : []),
          ...(sign && fact("birthday") ? [{ q: `What is ${nm}'s zodiac sign?`, a: `${nm} is ${/^[AEIOU]/.test(sign) ? "an" : "a"} ${sign}: ${fact("gender")?.toLowerCase() === "female" ? "her" : fact("gender")?.toLowerCase() === "male" ? "his" : "the"} birthday is ${fact("birthday")}.` }] : []),
          ...(firsts ? [{ q: `When did ${nm} first appear?`, a: `${nm} first appeared in ${appLabel(firsts.first)}${firsts.latest ? ` and most recently appeared in ${appLabel(firsts.latest)}` : ""}.` }] : []),
          ...(c.nameJp ? [{ q: `What is ${nm}'s Japanese name?`, a: `${nm} is written ${c.nameJp} in Japanese.` }] : []),
          { q: `Where can I watch ${nm}?`, a: home ? `Open the ${home.title} page for licensed streaming links and the full episode list.` : "Streaming links are listed on each anime page." },
        ]}
      /></div>
    </article>
  );
}
