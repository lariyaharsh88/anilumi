import prune from "@/data/index-prune.json";

/**
 * Indexed pages with no search or visitor signal (data/index-prune.json, Dec 2026): no Bing impressions in 3 months,
 * not shown by Google, under 3 visits a month (ChatGPT included), not a hub or our own research. Each page type's
 * index rule (lib/indexing.ts, lib/hindi.ts) checks this, and the sitemap leaves them out, so the robots tag and
 * the sitemap agree. Pure.
 */
const PRUNED = new Set((prune as { paths: string[] }).paths);
export const pruned = (path: string): boolean => PRUNED.has(path);
