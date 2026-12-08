/**
 * Outbound clicks, counted so a streaming service or partner can be shown how many readers AniLumi sends them
 * (GA4 event "outbound_click": service, host, source page). components/Analytics.tsx listens; this names the service.
 * Amazon has its own event (affiliate_click). Pure.
 */
const SERVICES: [RegExp, string][] = [
  [/(^|\.)crunchyroll\.com$/, "crunchyroll"],
  [/(^|\.)netflix\.com$/, "netflix"],
  [/(^|\.)(primevideo\.com|amazon\.(in|com)\/gp\/video)/, "prime-video"],
  [/(^|\.)(hotstar\.com|jiohotstar\.com|jiocinema\.com)$/, "jiohotstar"],
  [/(^|\.)sonyliv\.com$/, "sonyliv"],
  [/(^|\.)zee5\.com$/, "zee5"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)hidive\.com$/, "hidive"],
  [/(^|\.)(disneyplus\.com|hulu\.com|max\.com|tubitv\.com|pluto\.tv|retrocrush\.tv)$/, "other-streaming"],
  [/(^|\.)animeartacademy\.com$/, "anime-art-academy"],
  [/(^|\.)(amazon\.(in|com)|amzn\.to)$/, "amazon"],
  [/(^|\.)(t\.me|telegram\.me)$/, "telegram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
];

/** The service a link goes to, "other" for any other site, or null for our own pages and non-web links. */
export function outboundService(href: string, ownHost: string): string | null {
  let u: URL;
  try { u = new URL(href); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^www\./, "");
  if (host === ownHost.replace(/^www\./, "")) return null;
  const hp = `${host}${u.pathname}`;
  for (const [re, name] of SERVICES) if (re.test(host) || re.test(hp)) return name;
  return "other";
}
