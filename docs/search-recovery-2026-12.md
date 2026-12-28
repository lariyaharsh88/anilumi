# Search recovery plan: Bing and Google (drafted 14 Dec 2026, not started)

## What the data shows

| | Before | Now |
|---|---|---|
| Bing search impressions | ~2,600/day (19–25 Nov) | ~50/day (since 26 Nov), homepage only |
| Bing Copilot citations | 400–570/day (14–25 Nov) | 0–2/day (7–12 Dec) |
| Google (GSC) | ~15K impressions/day (late Oct) | 111 impressions in 11–13 Dec, ~all "anilumi" brand searches |
| GA4 sessions | | 1,675 in 11–13 Dec: ChatGPT 83%, direct 11%, Google 4%, Bing 4 sessions |

Bing fell in one day: 2.6K impressions on 25 Nov, 110 on 26 Nov. Before the drop its impressions were concentrated on
/hindi-dub (9.4K in 3 months), /, /hi/hindi-dub, /hindi-dub/movies/doraemon, /what-anime-is-this,
/anime-streaming-sites, /top/rated, /season/2026/fall.

**Not technical (checked 14 Dec):** Bing crawls normally (Site Explorer: 4,082 indexed, recent crawls return 200),
URL Inspection fetches the right /hindi-dub (correct title, canonical, `index, follow`), robots.txt allows Bingbot,
all 8 sitemaps load. Yet a Bing search for "hindi dubbed anime list anilumi" does not show the page. That is a
site-level demotion of everything except the homepage: the same pattern Google showed from early November.

## Likely cause

Both engines treat the site as **scaled, templated content**. On 25–26 Nov the site shipped a large batch of new
programmatic pages in a day (strongest rankings, powers pages, character tables, per-anime Tamil/Telugu pages,
bounties, film hubs) on top of ~18K URLs Bing knows about, most auto-generated from Kitsu/AniList data with AI-drafted
prose. Bing's 26 Nov cliff came within a day of that release.

## The constraint: don't hurt ChatGPT

ChatGPT sends 83% of visits and is still growing; it lands people on /hindi-dub, /what-anime-is-this, /,
/tamil-dub, film hubs, /free-anime-websites and per-anime Hindi pages. OAI-SearchBot may respect `noindex`, so any
prune must keep every page family ChatGPT lands on.

## Plan (each step needs a yes)

1. **Prune the long tail (local commit, then deploy).** Noindex and drop from sitemaps every page family with no
   search or ChatGPT landings in 90 days. Pull the GA4 90-day landing pages by family first; candidates:
   character pages without written notes, staff/voice-actor pages, birthday day pages, anime sub-pages (episodes,
   cast, how-long-to-watch, parents-guide, next-season) for shows outside the top ~300, studio pages,
   anime-dictionary entries with no clicks. Target: under ~1,000 indexable URLs, from ~2,800 in the sitemaps.
   **Done locally 14 Dec 2026 (not deployed):** GA4 landings 15 Sep-13 Dec pulled (2,370 URLs). The sitemaps
   actually held 1,781 URLs, not ~2,800. 703 more pages were noindexed and left out of the sitemaps (data/index-prune.json,
   now 1,099 paths), taking them to 1,078. By sitemap: anime (pages and sub-pages) 747 to 374, watch orders 291 to
   65, people 58 to 14 (unvisited Hindi voice artists), pages 114 to 77 (the 37 dictionary entries), lists 147 to
   135, characters 203 to 192; Hindi 207 and birthdays 14 unchanged. Kept: anything with 2+ GA4 landings (ChatGPT included),
   anything Bing or Google showed, every dub page and hub, anime airing or finished since 1 Oct, and every page on a
   measured demand list. Six page types that ignored the prune list for their robots tag now honour it
   (lib/indexing.ts robotsUnlessPruned). The ~1,000 target is met; going further would cut pages with demand data.
2. **Stop shipping new template families** until Bing recovers: no new programmatic page types; improve the pages
   that earn visits instead (Hindi hubs, film hubs, scene search).
3. **Make the top pages visibly human:** finish the hand review of the 50 pages in docs/review-queue-2026-12.md so
   the "Not yet checked by a person" line comes off; add a named reviewer and the method on each.
4. **Bing:** run Site Scan (pending), then ask Bing Webmaster support (existing case #02462677 or a new one) for a
   review, saying what was pruned. Resubmit sitemaps after the prune.
   **Done 17 Dec 2026:** sitemap index resubmitted in Bing Webmaster; IndexNow sent the 5 newly indexed titles and
   the hubs (HTTP 200); a new support ticket filed through the Webmaster support form (Ranking → "My site suddenly
   dropped in ranking", from epicindiatrips@gmail.com; replies come by email). Note: #02462677 is a Cloudflare billing
   case, not a Bing one.
   **Outcome:** ticket UCM000007614932. Escalated 18 Dec; on 21 Dec Bing support wrote that its Product Review Group
   "decided to lift the block" and to allow 2-3 weeks for crawling, indexing and serving (so ~4-11 Jan 2027). No reason
   given. Check Bing impressions by page around 11 Jan.
   **28 Dec check:** Bing already recovered: clicks 38 on 21 Dec, then 81/86/90/69/93 a day 22-26 Dec (pre-block peak
   was ~85/day), impressions ~2K/day. GA4 last 7 days (21-27 Dec): 2,671 sessions (~380/day): ChatGPT 1,460, direct 446,
   Bing 386, DuckDuckGo 120, Google 67. Google: 423 clicks/28d, 391 of them brand ("anilumi"), so still suppressed.
   GSC 5xx (315 URLs): 314 date from the 1-2 Nov move and now answer 200 (or a challenge for non-browser clients);
   the live cause was openings-endings pages while the AnimeThemes API returned 503 (fixed in 4ee1922: noindex
   fallback page). After that deploy, press "Validate fix" on the 5xx report.
   Bing pages ranking ~2-3 with almost no clicks: /season/2026/fall, /anime-trailers, /upcoming-seasons.
   Year in titles (getFullYear, ~40 pages) is baked into the static copies: re-render them on/after 1 Jan 2027.
   Google (28 Dec): Manual actions and Security issues both "No issues detected", so there is no reconsideration
   request to file; the suppression is algorithmic (2,514 "Crawled - currently not indexed"). Only quality, pruning
   and links move it. Bing zero-click titles rewritten in ec92d2b (/schedule, /upcoming-seasons, /voice-actors,
   /where-to-watch).
   Google (Search Console emails): 21 Dec "Blocked by robots.txt" for some sitemap URLs (none of the 1,097 current
   sitemap URLs is blocked for Googlebot or Bingbot, checked 28 Dec: likely old URLs); 24 Dec validation of the
   "Server error (5xx)" fix failed, some pages still affected (needs the GSC report to see which).
5. **Measure** weekly: Bing impressions by page, Copilot citations, GSC non-brand impressions. Recovery after a
   prune usually takes weeks; re-assess mid-January 2027.

## Not recommended

- Mass deletion (404s) of pages: noindex keeps them for visitors and ChatGPT.
- More IndexNow pushes or re-requesting indexing: crawling isn't the problem.
