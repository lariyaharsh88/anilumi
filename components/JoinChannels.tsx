"use client";
import { site } from "@/lib/site";
import { track } from "@/lib/track";

/**
 * "Follow for new dubs" next to the Indian dub lists: one tap to the WhatsApp or Telegram channel (lib/site.ts),
 * no sign-up, unlike the email alert beside it. Three sizes: the full box, a one-line `compact` note, and a slim
 * `strip` for the top of a page. Clicks go to GA4
 * as `channel_join` with the channel and the CTA, the same way lead forms report their `source`.
 */
export default function JoinChannels({ source, lang = "Hindi", compact = false, strip = false, hi = false, className = "" }: { source: string; lang?: string; compact?: boolean; strip?: boolean; hi?: boolean; className?: string }) {
  const channels = site.channels;
  const link = (c: (typeof channels)[number], cls: string) => (
    <a key={c.name} href={c.url} target="_blank" rel="noopener nofollow" className={cls} onClick={() => track("channel_join", { channel: c.name.toLowerCase(), source })}>
      {c.name === "WhatsApp" ? "💬" : "✈️"} {c.name}
    </a>
  );

  // A slim row for the top of a page, under the answer: most visitors arrive from a ChatGPT link, read the first
  // screen and leave, so the mid-page box never reaches them. `hi` writes it in Hindi (the /hi pages).
  if (strip) {
    return (
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-emerald-400/30 bg-emerald-400/[.06] px-3 py-2 ${className}`}>
        <p className="text-sm font-medium text-ink">{hi ? "🔔 नए हिंदी डब, जिस दिन जुड़ें उसी दिन:" : `🔔 New ${lang} dubs the day they\u2019re added, free:`}</p>
        <div className="flex gap-2">
          {channels.map((c) => link(c, `rounded-lg px-3 py-1 text-sm font-semibold ${c.name === "WhatsApp" ? "bg-emerald-700 text-snow hover:bg-emerald-800" : "border border-line text-ink hover:border-violet"}`))}
        </div>
      </div>
    );
  }
  if (compact) {
    return (
      <p className={`text-xs text-muted ${className}`}>
        🔔 New {lang} dubs the day they&rsquo;re added: {channels.map((c, i) => <span key={c.name}>{i ? " · " : ""}{link(c, "font-medium text-violet hover:underline")}</span>)}
      </p>
    );
  }
  return (
    <div className={`flex flex-col gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/[.06] p-4 sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div>
        <p className="font-semibold text-ink">🔔 Get new {lang} dubs on WhatsApp or Telegram</p>
        <p className="mt-0.5 text-sm text-muted">One tap, no sign-up. A post when an official dub is added, plus what&rsquo;s free this week.</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {channels.map((c) => link(c, c.name === "WhatsApp" ? "btn-primary" : "btn-outline"))}
      </div>
    </div>
  );
}
