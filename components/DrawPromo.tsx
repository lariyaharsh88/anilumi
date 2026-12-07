"use client";
import { ANIME_ART_ACADEMY_URL, affiliateRel } from "@/lib/affiliate";
import { track } from "@/lib/track";

/**
 * Sponsored: Anime Art Academy, an online drawing school run by working Japanese animators and manga artists. Shown
 * where a reader is looking at a character they might want to draw; nothing until the referral link is set.
 */
export default function DrawPromo({ name, source, className = "" }: { name?: string; source: string; className?: string }) {
  if (!ANIME_ART_ACADEMY_URL) return null;
  return (
    <aside className={`card p-4 ${className}`} aria-label="Sponsored: learn to draw anime">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Sponsored</p>
      <h2 className="mt-1 font-semibold text-ink">✏️ {name ? `Want to draw ${name}?` : "Want to draw your favourite characters?"} Learn from Japanese pros</h2>
      <p className="mt-1 text-sm text-muted">
        Anime Art Academy&apos;s video lessons are made by working Japanese animators, illustrators and manga artists, from faces and bodies to colouring.
        Send in your drawings and the same instructors reply in English, with corrections drawn on your work.
      </p>
      <a
        href={ANIME_ART_ACADEMY_URL}
        target="_blank"
        rel={affiliateRel}
        className="btn-outline mt-3 inline-flex"
        onClick={() => track("affiliate_click", { store: "animeartacademy", source })}
      >
        Try the free taster course →
      </a>
      <p className="mt-2 text-[11px] text-muted">AniLumi earns a commission if you buy a course through this link.</p>
    </aside>
  );
}
