import { NextResponse } from "next/server";
import { kitsuByAniListIds, kitsuByExternalIds, posterUrl } from "@/lib/kitsu";
import { snapshotOrder } from "@/lib/wosnap";
import { dubFor } from "@/lib/hindidub";
import { hasHindi, hindiPath } from "@/lib/hindi";

/**
 * GET /api/anilist-map?ids=21034,16498&mal=21034:29787 → AniLumi pages for AniList ids (used by the scene search),
 * with what a visitor asks next: whether it has a watch order and an official Hindi dub. `mal` pairs an AniList id
 * with its MyAnimeList id (trace.moe returns both): Kitsu's AniList cross-references miss some titles, mostly new
 * ones, that its MyAnimeList ones have (2 of the 3 misses among AniList's 553 most popular and trending, Dec 2026).
 */
export async function GET(req: Request) {
  const ids = [...new Set((new URL(req.url).searchParams.get("ids") || "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 20);
  if (!ids.length) return NextResponse.json({ map: {} });
  const found = await kitsuByAniListIds(ids);
  const mal = new Map((new URL(req.url).searchParams.get("mal") || "").split(",").map((p) => p.split(":").map(Number)).filter(([a, m]) => ids.includes(a) && !found.has(a) && Number.isInteger(m) && m > 0).map(([a, m]) => [m, a] as const));
  if (mal.size) for (const [m, a] of await kitsuByExternalIds("myanimelist/anime", [...mal.keys()])) found.set(mal.get(m)!, a);
  const map = Object.fromEntries([...found].map(([id, a]) => {
    const dub = dubFor(a);
    return [id, { id: a.id, status: a.status, slug: a.slug, title: a.title, poster: posterUrl(a, "small"), episodes: a.episodeCount, watchOrder: Boolean(snapshotOrder(a.id)), hindi: dub?.status === "available" ? (hasHindi(dub.s) ? hindiPath(dub.s) : `/anime/${a.slug}`) : null }];
  }));
  return NextResponse.json({ map }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
}
