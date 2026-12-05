/**
 * AniList GraphQL client plus cast and voice-actor data. AniList's character and staff data is far
 * richer than Kitsu's, so voice actors come from here. Everything fails soft (null / empty) and is
 * cached by Next's fetch cache plus a small in-process memo, because the public API is rate-limited.
 */
import { getAniListId, kitsuByAniListIds, ANILIST_MIN_REVALIDATE, ANILIST_SKIPPED, UpstreamError, type Anime } from "./kitsu";
import { castFromSnapshot } from "./castsnap";
import { popularFromSnapshot, voiceActorFromSnapshot } from "./vasnap";
import { alAnime } from "./alsnap";

/**
 * How long to wait before retrying, or null to give up. 429s honour Retry-After (capped); network errors,
 * timeouts and 5xx get two quick retries with backoff, because from Render's shared IPs AniList fails
 * intermittently and a single miss used to leave ISR pages cached without their AniList half. Pure.
 */
export function retryDelay(failure: { status?: number; network?: boolean; retryAfter?: number }, attempt: number): number | null {
  if (failure.status === 429) return attempt < 2 ? Math.min(failure.retryAfter || 2, 8) * 1000 : null;
  const transient = failure.network || (failure.status !== undefined && failure.status >= 500);
  return transient && attempt < 2 ? [700, 1800][attempt] : null;
}

// After AniList says "wait N seconds" beyond what we retried, skip calls until then instead of piling on.
let coolUntil = 0;

/** Most recent failure, shown by /api/version so Render-only AniList trouble can be seen from outside. */
export const anilistHealth: { lastFailure: { op: string; why: string; at: string } | null } = { lastFailure: null };
const opName = (q: string) => q.match(/\{\s*(?:Page\([^)]*\)\s*\{\s*)?(\w+)/)?.[1] || "query";

/**
 * `strict`: for pages whose main content comes from AniList. A network error, 5xx or exhausted 429 throws
 * UpstreamError instead of returning null, so the page errors (and is retried) rather than caching an
 * empty "nothing found" result for days. A real 404 (no such staff/media) still returns null.
 */
export async function anilist<T>(query: string, variables: Record<string, unknown>, revalidate: number, { strict = false }: { strict?: boolean } = {}): Promise<T | null> {
  if (process.env.ANILIST_ENRICH === "0") return null;
  // Slow-changing data (cached a day or more) also lives in MongoDB, which survives deploys: a week-old copy is
  // used as is, and any older copy stands in when AniList refuses (lib/alcache.ts).
  const durable = revalidate >= 86400 && process.env.MONGODB_URI ? await import("./alcache").catch(() => null) : null;
  const key = durable ? durable.cacheKey(query, variables) : "";
  const saved = durable ? await durable.readCached(key) : null;
  if (saved?.fresh) return saved.data as T;
  // Not called from Cloudflare (lib/kitsu.ts ANILIST_SKIPPED): stored copy, else queued for the hourly sync job.
  if (ANILIST_SKIPPED) {
    if (saved) return saved.data as T;
    if (durable) durable.enqueue(key, opName(query), query, variables);
    if (strict) throw new UpstreamError("AniList isn't called from Cloudflare; queued for the sync job");
    return null;
  }
  const fail = (why: string) => {
    console.warn(`[anilist] ${opName(query)} failed: ${why}${saved ? " (served the stored copy)" : ""}`);
    anilistHealth.lastFailure = { op: opName(query), why, at: new Date().toISOString() };
    if (saved) return saved.data as T;
    if (durable) durable.enqueue(key, opName(query), query, variables); // fetched in the background; next ask has it
    if (strict) throw new UpstreamError(`AniList unavailable: ${why}`);
    return null;
  };
  if (Date.now() < coolUntil) return fail("cooling down after rate limit");
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    let failure: { status?: number; network?: boolean; retryAfter?: number; why: string };
    try {
      const res = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables }),
        next: { revalidate: Math.max(revalidate, ANILIST_MIN_REVALIDATE) },
        signal: AbortSignal.timeout(Number(process.env.ANILIST_TIMEOUT_MS) || 5000),
      });
      if (res.status === 404) return null;
      if (res.ok) {
        const j = (await res.json()) as { data?: T; errors?: { status?: number; message?: string }[] };
        // GraphQL can answer 200 with an internal error and no data: treat that as a 5xx, not "not found".
        if (j.data || !j.errors?.length) {
          if (durable && j.data) durable.writeCached(key, opName(query), j.data, query, variables);
          return j.data ?? null;
        }
        const st = j.errors[0].status || 500;
        if (st === 404) return null;
        failure = { status: st, why: `GraphQL ${st}` };
      } else {
        const ra = Number(res.headers.get("retry-after")) || undefined;
        failure = { status: res.status, retryAfter: ra, why: `HTTP ${res.status}` };
        if (res.status === 429 && ra && ra > 8) coolUntil = Date.now() + ra * 1000;
        // AniList refuses Cloudflare's network outright (403). Asking again won't help: stop for 15 minutes and let
        // the queue + background sync (scripts/anilist-sync.mts, from GitHub) fetch it.
        if (res.status === 403) coolUntil = Date.now() + 15 * 60_000;
      }
    } catch (err) {
      if (err instanceof UpstreamError) throw err;
      failure = { network: true, why: (err as Error).name };
    }
    const wait = retryDelay(failure, attempt);
    // Keep the whole call well under a page render's patience.
    if (wait === null || Date.now() - started + wait > 20000) return fail(`${failure.why} after ${attempt + 1} attempt${attempt ? "s" : ""}`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

const memo = new Map<string, { v: unknown; exp: number }>();
// Calls already in flight, so a page and its generateMetadata (rendered concurrently) share one fetch.
const inflight = new Map<string, Promise<unknown>>();
export async function memoized<T>(key: string, ttlMs: number, fn: () => Promise<T | null>): Promise<T | null> {
  const hit = memo.get(key);
  if (hit && hit.exp > Date.now()) return hit.v as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T | null>;
  const p = fn().then((v) => {
    if (v !== null) memo.set(key, { v, exp: Date.now() + ttlMs });
    return v;
  }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/* ---------------- helpers (pure) ---------------- */

/** "Yūki Kaji" → "yuki-kaji". */
export function slugify(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const vaPath = (va: { id: number; name: string }) => `/voice-actor/${va.id}-${slugify(va.name) || "va"}`;

/** "95672-yuuki-kaji" → 95672. */
export function vaIdFromParam(p: string): number | null {
  const m = decodeURIComponent(p).match(/^(\d+)/);
  return m ? Number(m[1]) : null;
}

/** Name match that ignores order, case and accents: "Yeager Eren" ≈ "Eren Yeager". */
export function sameName(a: string, b: string): boolean {
  const k = (s: string) => slugify(s).split("-").filter(Boolean).sort().join(" ");
  return Boolean(a && b) && k(a) === k(b);
}

export type BioFact = { label: string; value: string };

/**
 * AniList bios are markdown with spoiler tags, link lists and "__Key:__ value" fact lines.
 * Returns readable paragraphs plus the facts. Pure.
 */
export function cleanBio(md: string | null): { text: string; facts: BioFact[] } {
  if (!md) return { text: "", facts: [] };
  const facts: BioFact[] = [];
  const keep: string[] = [];
  let skipping = false;
  const plain = (s: string) =>
    s
      .replace(/~!([\s\S]*?)!~/g, "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/__|\*\*|~~/g, "")
      .replace(/\s+/g, " ")
      .trim();
  for (const raw of md.replace(/~!([\s\S]*?)!~/g, "").split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const fact = line.match(/^__([^_:]{2,30}):__\s*(.+)$/) || line.match(/^\*\*([^*:]{2,30}):\*\*\s*(.+)$/);
    if (fact) {
      const v = plain(fact[2]);
      if (v && v.length <= 80) facts.push({ label: fact[1].trim(), value: v });
      else skipping = true; // "__Non-Anime Roles:__" style section headers
      continue;
    }
    if (/^__[^_]+__\s*:?$/.test(line)) { skipping = true; continue; }
    if (skipping && /^[-*•]/.test(line)) continue;
    if (/^[-*•]/.test(line)) continue;
    skipping = false;
    const p = plain(line);
    if (!p || /^[\w .()'&-]+( \| [\w .()'&-]+)+$/.test(p)) continue; // "Profile | Twitter | Instagram"
    keep.push(p);
  }
  let text = keep.join("\n\n");
  if (text.length > 1400) text = text.slice(0, 1400).replace(/\s+\S*$/, "") + "…";
  return { text, facts: facts.slice(0, 8) };
}

/* ---------------- cast of an anime ---------------- */

export type Va = { id: number; name: string; native: string | null; image: string | null };
export type CastEntry = {
  character: { id: number; name: string; native: string | null; image: string | null; favourites: number };
  role: "MAIN" | "SUPPORTING" | "BACKGROUND";
  jp: Va | null;
  en: Va | null;
  otherDubs: number;
};
export type Cast = { anilistId: number; entries: CastEntry[]; total: number };

type AlName = { full: string; native: string | null };
type AlVa = { id: number; name: AlName; image: { medium: string | null } | null; languageV2: string };
const toVa = (v: AlVa | undefined): Va | null => (v ? { id: v.id, name: v.name.full.trim(), native: v.name.native, image: v.image?.medium || null } : null);

export async function getCast(kitsuId: string, perPage = 25, strict = false): Promise<Cast | null> {
  const id = await getAniListId(kitsuId);
  if (!id) return null;
  // Popular shows come from the monthly snapshot: no live AniList call (30 requests a minute).
  const snap = await castFromSnapshot(id, perPage);
  if (snap) return snap;
  return memoized(`cast:${id}:${perPage}`, 6 * 3600_000, async () => {
    // voiceActorRoles (not aliased voiceActors(language:…)): AniList ignores per-alias arguments.
    const d = await anilist<{ Media: { characters: { pageInfo: { total: number }; edges: { role: CastEntry["role"]; node: { id: number; name: AlName; image: { medium: string | null } | null; favourites?: number }; voiceActorRoles: { voiceActor: AlVa | null }[] }[] } } | null }>(
      "query($id:Int,$n:Int){Media(id:$id,type:ANIME){characters(sort:[ROLE,RELEVANCE,ID],perPage:$n){pageInfo{total} edges{role node{id name{full native} image{medium} favourites} voiceActorRoles(sort:[RELEVANCE,ID]){voiceActor{id name{full native} image{medium} languageV2}}}}}}",
      { id, n: perPage },
      86400,
      { strict },
    );
    const c = d?.Media?.characters;
    if (!c) return null;
    return {
      anilistId: id,
      total: c.pageInfo.total,
      entries: c.edges.map((e) => {
        const vas = (e.voiceActorRoles || []).map((r) => r.voiceActor).filter((v): v is AlVa => Boolean(v));
        const jp = vas.find((v) => v.languageV2 === "Japanese");
        const en = vas.find((v) => v.languageV2 === "English");
        return {
          character: { id: e.node.id, name: e.node.name.full.trim(), native: e.node.name.native, image: e.node.image?.medium || null, favourites: e.node.favourites || 0 },
          role: e.role,
          jp: toVa(jp),
          en: toVa(en),
          otherDubs: new Set(vas.map((v) => v.languageV2).filter((l) => l !== "Japanese" && l !== "English")).size,
        };
      }),
    };
  });
}

/* ---------------- a voice actor ---------------- */

export type VaRole = {
  media: { id: number; title: string; format: string | null; year: number | null; popularity: number; score: number | null; cover: string | null };
  role: string;
  characters: { id: number; name: string; image: string | null }[];
};
export type VoiceActor = Va & {
  alternative: string[];
  imageLarge: string | null;
  bio: string | null;
  occupations: string[];
  gender: string | null;
  birth: { year: number | null; month: number | null; day: number | null } | null;
  age: number | null;
  yearsActive: number[];
  homeTown: string | null;
  language: string | null;
  favourites: number;
  totalRoles: number;
  roles: VaRole[];
  /** Production credits (director, music, original creator…), grouped per anime. */
  work: StaffWork[];
};
export type StaffWork = { media: VaRole["media"]; roles: string[] };

export type AlStaff = {
  id: number; name: AlName & { alternative: string[] }; image: { large: string | null; medium: string | null } | null; description: string | null;
  primaryOccupations: string[]; gender: string | null; dateOfBirth: { year: number | null; month: number | null; day: number | null } | null;
  age: number | null; yearsActive: number[]; homeTown: string | null; languageV2: string | null; favourites: number;
  characterMedia: { pageInfo: { total: number }; edges: { characterRole: string; node: AlMediaNode; characters: ({ id: number; name: { full: string }; image: { medium: string | null } | null } | null)[] }[] };
  staffMedia?: { edges: { staffRole: string; node: AlMediaNode }[] };
};
type AlMediaNode = { id: number; format: string | null; title: { romaji: string; english: string | null }; popularity: number; seasonYear: number | null; startDate: { year: number | null } | null; averageScore: number | null; coverImage: { medium: string | null } | null; isAdult: boolean };
const toMedia = (n: AlMediaNode): VaRole["media"] => ({ id: n.id, title: n.title.english || n.title.romaji, format: n.format, year: n.seasonYear ?? n.startDate?.year ?? null, popularity: n.popularity, score: n.averageScore ? n.averageScore / 10 : null, cover: n.coverImage?.medium || null });

/** Group production credits per anime, most popular first, adult titles dropped. Pure. */
export function groupWork(edges: { staffRole: string; node: AlMediaNode }[]): StaffWork[] {
  const byId = new Map<number, StaffWork>();
  for (const e of edges) {
    if (e.node.isAdult) continue;
    const w = byId.get(e.node.id) ?? { media: toMedia(e.node), roles: [] };
    if (!w.roles.includes(e.staffRole)) w.roles.push(e.staffRole);
    byId.set(e.node.id, w);
  }
  return [...byId.values()].sort((a, b) => b.media.popularity - a.media.popularity);
}

export const STAFF_Q =
  "query($id:Int,$p:Int){Staff(id:$id){id name{full native alternative} image{large medium} description primaryOccupations gender dateOfBirth{year month day} age yearsActive homeTown languageV2 favourites characterMedia(page:$p,perPage:50,sort:[POPULARITY_DESC]){pageInfo{total} edges{characterRole node{id format title{romaji english} popularity seasonYear startDate{year} averageScore coverImage{medium} isAdult} characters{id name{full} image{medium}}}} staffMedia(page:1,perPage:50,sort:[POPULARITY_DESC],type:ANIME){edges{staffRole node{id format title{romaji english} popularity seasonYear startDate{year} averageScore coverImage{medium} isAdult}}}}}";

/** One person from STAFF_Q's two role pages (adult titles dropped, each anime once). Pure. */
export function toVoiceActor(s: AlStaff, more: AlStaff | null = null): VoiceActor {
  const edges = [...s.characterMedia.edges, ...(more?.characterMedia.edges || [])];
  const seen = new Set<number>();
  const roles: VaRole[] = [];
  for (const e of edges) {
    if (e.node.isAdult || seen.has(e.node.id)) continue;
    seen.add(e.node.id);
    roles.push({
      media: toMedia(e.node),
      role: e.characterRole,
      characters: e.characters.filter((c): c is NonNullable<typeof c> => Boolean(c)).map((c) => ({ id: c.id, name: c.name.full.trim(), image: c.image?.medium || null })),
    });
  }
  return {
    id: s.id, name: s.name.full.trim(), native: s.name.native, image: s.image?.medium || null, imageLarge: s.image?.large || null,
    alternative: (s.name.alternative || []).filter(Boolean), bio: s.description, occupations: s.primaryOccupations || [], gender: s.gender,
    birth: s.dateOfBirth?.month ? s.dateOfBirth : null, age: s.age, yearsActive: s.yearsActive || [], homeTown: s.homeTown,
    language: s.languageV2, favourites: s.favourites, totalRoles: s.characterMedia.pageInfo.total, roles,
    work: groupWork(s.staffMedia?.edges || []),
  };
}

/** Snapshot first (data/voice-actors.json), so the most-followed voice actors never depend on AniList being up. */
export async function getVoiceActor(staffId: number): Promise<VoiceActor | null> {
  const snap = await voiceActorFromSnapshot(staffId);
  if (snap) return snap;
  return memoized(`va:${staffId}`, 6 * 3600_000, async () => {
    const [p1, p2] = await Promise.all([1, 2].map((p) => anilist<{ Staff: AlStaff | null }>(STAFF_Q, { id: staffId, p }, 86400, { strict: p === 1 })));
    return p1?.Staff ? toVoiceActor(p1.Staff, p2?.Staff ?? null) : null;
  });
}

export type PopularVa = Va & { language: string | null; favourites: number };
type AlPopular = { id: number; name: AlName; image: { medium: string | null } | null; primaryOccupations: string[]; languageV2: string | null; favourites: number };
export const POPULAR_VA_Q = "query($p:Int){Page(page:$p,perPage:50){staff(sort:FAVOURITES_DESC){id name{full native} image{medium} primaryOccupations languageV2 favourites}}}";

/** Most-favourited staff → the voice actors among them. Pure. */
export const toPopular = (staff: AlPopular[]): PopularVa[] =>
  staff
    .filter((s) => s.primaryOccupations?.some((o) => /voice actor/i.test(o)))
    .map((s) => ({ id: s.id, name: s.name.full.trim(), native: s.name.native, image: s.image?.medium || null, language: s.languageV2, favourites: s.favourites }));

/** Voice actors most favourited on AniList (hub page and sitemap): the snapshot, or live if there isn't one. */
export async function popularVoiceActors(): Promise<PopularVa[]> {
  const snap = await popularFromSnapshot();
  if (snap.length) return snap;
  const pages = await Promise.all([1, 2].map((p) => anilist<{ Page: { staff: AlPopular[] } }>(POPULAR_VA_Q, { p }, 86400)));
  return toPopular(pages.flatMap((d) => d?.Page.staff || []));
}

/* ---------------- sequel announcements ---------------- */

export type AlSequel = { anilistId: number; title: string; status: "finished" | "current" | "upcoming"; startDate: string | null; expected: string | null; format: string | null };
const AL_STATUS = { FINISHED: "finished", RELEASING: "current", HIATUS: "current", NOT_YET_RELEASED: "upcoming" } as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** AniList's direct anime sequel, which often appears before Kitsu lists it. Pure mapping in alSequelFrom. */
export function alSequelFrom(edges: { relationType: string; node: { id: number; type: string; format: string | null; status: string; title: { romaji: string; english: string | null }; startDate: { year: number | null; month: number | null; day: number | null } | null } }[]): AlSequel | null {
  const e = edges.find((x) => x.relationType === "SEQUEL" && x.node.type === "ANIME" && x.node.status in AL_STATUS);
  if (!e) return null;
  const d = e.node.startDate;
  const full = d?.year && d.month && d.day ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}` : null;
  const expected = !full && d?.year ? (d.month ? `${MONTHS[d.month - 1]} ${d.year}` : String(d.year)) : null;
  return { anilistId: e.node.id, title: e.node.title.english || e.node.title.romaji, status: AL_STATUS[e.node.status as keyof typeof AL_STATUS], startDate: full, expected, format: e.node.format };
}

export async function getAniListSequel(kitsuId: string): Promise<AlSequel | null> {
  const id = await getAniListId(kitsuId);
  if (!id) return null;
  // Live first, because sequel news changes week to week; the monthly snapshot answers when AniList refuses.
  try {
    const d = await anilist<{ Media: { relations: { edges: Parameters<typeof alSequelFrom>[0] } } | null }>(
      "query($id:Int){Media(id:$id,type:ANIME){relations{edges{relationType node{id type format status title{romaji english} startDate{year month day}}}}}}",
      { id },
      86400, // a day: it sets the anime page's expiry for finished shows, and sequel news is rare
      { strict: true },
    );
    return d?.Media ? alSequelFrom(d.Media.relations.edges) : null;
  } catch {
    return alAnime(id)?.q ?? null;
  }
}

/* ---------------- fan recommendations ---------------- */

export type FanRec = { anilistId: number; votes: number; title: string; cover: string | null; year: number | null; format: string | null; anime: Anime | null };

type AlRecNode = { rating: number; mediaRecommendation: { id: number; type: string; format: string | null; seasonYear: number | null; isAdult: boolean; title: { romaji: string; english: string | null }; coverImage: { medium: string | null } | null } | null };

/** Keep positively rated, non-adult anime recommendations, most votes first. Pure. */
export function pickRecs(nodes: AlRecNode[], limit = 12): Omit<FanRec, "anime">[] {
  const seen = new Set<number>();
  return nodes
    .filter((n) => n.rating > 0 && n.mediaRecommendation && n.mediaRecommendation.type === "ANIME" && !n.mediaRecommendation.isAdult)
    .sort((x, y) => y.rating - x.rating)
    .filter((n) => (seen.has(n.mediaRecommendation!.id) ? false : (seen.add(n.mediaRecommendation!.id), true)))
    .slice(0, limit)
    .map((n) => {
      const m = n.mediaRecommendation!;
      return { anilistId: m.id, votes: n.rating, title: m.title.english || m.title.romaji, cover: m.coverImage?.medium || null, year: m.seasonYear, format: m.format };
    });
}

/** "Fans who liked this also liked…": AniList's user-voted recommendations, linked to our pages when Kitsu has them. */
export async function getFanRecommendations(kitsuId: string, limit = 12): Promise<FanRec[]> {
  const id = await getAniListId(kitsuId);
  if (!id) return [];
  const snap = alAnime(id);
  const recs = snap ? snap.r.slice(0, limit) : pickRecs((await anilist<{ Media: { recommendations: { nodes: AlRecNode[] } } | null }>(
    "query($id:Int){Media(id:$id,type:ANIME){recommendations(sort:[RATING_DESC,ID],perPage:25){nodes{rating mediaRecommendation{id type format seasonYear isAdult title{romaji english} coverImage{medium}}}}}}",
    { id },
    86400,
  ))?.Media?.recommendations.nodes || [], limit);
  if (!recs.length) return [];
  const kitsu = await kitsuByAniListIds(recs.map((r) => r.anilistId));
  return recs.map((r) => ({ ...r, anime: kitsu.get(r.anilistId) ?? null }));
}

/* ---------------- key staff of an anime ---------------- */

export type StaffPerson = { id: number; name: string; image: string | null; voices: boolean };
export type KeyStaff = { role: string; people: StaffPerson[] };

// Credits worth showing on an anime page, in display order. AniList roles carry qualifiers ("Director (eps 1-12)").
const KEY_ROLES: [string, RegExp][] = [
  ["Original creator", /^(original (creator|story|work)|original character design)/i],
  ["Director", /^(chief )?director\b(?! of photography)/i],
  ["Series composition", /^series composition/i],
  ["Script", /^(script|screenplay)\b/i],
  ["Character design", /^character design\b/i],
  ["Music", /^music\b/i],
];

/** Group raw credits into the key roles, up to 3 people each, first credit wins. Pure. */
export function keyStaffFrom(edges: { role: string; node: { id: number; name: { full: string }; image: { medium: string | null } | null; primaryOccupations: string[] | null } }[]): KeyStaff[] {
  return KEY_ROLES.flatMap(([label, re]) => {
    const people: StaffPerson[] = [];
    for (const e of edges) {
      if (!re.test(e.role.trim()) || people.some((p) => p.id === e.node.id) || people.length >= 3) continue;
      people.push({ id: e.node.id, name: e.node.name.full.trim(), image: e.node.image?.medium || null, voices: (e.node.primaryOccupations || []).some((o) => /voice actor/i.test(o)) });
    }
    return people.length ? [{ role: label, people }] : [];
  });
}

export async function getKeyStaff(kitsuId: string): Promise<KeyStaff[]> {
  const id = await getAniListId(kitsuId);
  if (!id) return [];
  const snap = alAnime(id);
  if (snap) return snap.k;
  const d = await anilist<{ Media: { staff: { edges: Parameters<typeof keyStaffFrom>[0] } } | null }>(
    "query($id:Int){Media(id:$id,type:ANIME){staff(sort:[RELEVANCE,ID],perPage:50){edges{role node{id name{full} image{medium} primaryOccupations}}}}}",
    { id },
    86400,
  );
  return keyStaffFrom(d?.Media?.staff.edges || []);
}

/** Production staff get /staff/…; voice actors keep /voice-actor/… */
export const staffPath = (p: { id: number; name: string }) => `/staff/${p.id}-${slugify(p.name) || "staff"}`;
export const personPath = (p: { id: number; name: string; voices?: boolean }) => (p.voices ? vaPath(p) : staffPath(p));

/**
 * AniList's minutes-per-episode for a Kitsu title (fallback when Kitsu has no episode length). Strict, so an
 * outage errors the render (ISR keeps the previous page) instead of caching a page with no runtime.
 */
export async function getAniListDuration(kitsuId: string): Promise<number | null> {
  const id = await getAniListId(kitsuId).catch(() => null);
  if (!id) return null;
  const snap = alAnime(id);
  if (snap?.d) return snap.d;
  const d = await anilist<{ Media: { duration: number | null } | null }>("query($id:Int){Media(id:$id,type:ANIME){duration}}", { id }, 86400 * 7, { strict: true });
  return d?.Media?.duration || null;
}

/** Structured facts for an AniList character (age, gender, blood type, birthday, "__Height:__" lines). */
export async function getAniListCharacter(id: number): Promise<import("./charfacts").AniListCharacter | null> {
  const d = await anilist<{ Character: { age: string | null; gender: string | null; bloodType: string | null; dateOfBirth: { month: number | null; day: number | null } | null; description: string | null; favourites: number | null } | null }>(
    "query($id:Int){Character(id:$id){age gender bloodType dateOfBirth{month day} description favourites}}",
    { id },
    86400 * 7,
  );
  const c = d?.Character;
  if (!c) return null;
  return { age: c.age, gender: c.gender, bloodType: c.bloodType, dateOfBirth: c.dateOfBirth, lines: cleanBio(c.description).facts, favourites: c.favourites || 0 };
}
