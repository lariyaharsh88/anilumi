"use client";
import type { ReactNode } from "react";
import Link from "@/components/Link";
import { ANIME_ART_ACADEMY_TASTER, ANIME_ART_ACADEMY_URL, affiliateRel } from "@/lib/affiliate";
import { track } from "@/lib/track";
import AcademyCoupon from "@/components/AcademyCoupon";

/** A tracked link to Anime Art Academy: the referral link when set, else the plain taster-course page. */
export function AcademyLink({ source, className, children }: { source: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={ANIME_ART_ACADEMY_URL || ANIME_ART_ACADEMY_TASTER}
      target="_blank"
      rel={affiliateRel}
      className={className}
      onClick={() => track("affiliate_click", { store: "animeartacademy", source })}
    >
      {children}
    </a>
  );
}

/**
 * Sponsored: Anime Art Academy, an online drawing school run by working Japanese animators and manga artists. Shown
 * where a reader is looking at a character they might want to draw; nothing until the referral link is set.
 */
export default function DrawPromo({ name, source, className = "" }: { name?: string; source: string; className?: string }) {
  if (!ANIME_ART_ACADEMY_URL) return null;
  return (
    <aside className={`card gap-4 p-4 sm:flex ${className}`} aria-label="Sponsored: learn to draw anime">
      <AcademyLink source={`${source}-banner`} className="mb-3 block shrink-0 sm:mb-0 sm:w-48">
        {/* The school's own banner (affiliate resources), 300x250. */}
        <img src="/partners/anime-art-academy-300x250.webp" width={300} height={250} loading="lazy" decoding="async" alt="Anime Art Academy: Wanna draw anime and manga? Ask a Japanese pro! Start a free lecture." className="w-full max-w-[300px] rounded-lg" />
      </AcademyLink>
      <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Sponsored</p>
      <h2 className="mt-1 font-semibold text-ink">✏️ {name ? `Want to draw ${name}?` : "Want to draw your favourite characters?"} Learn from Japanese pros</h2>
      <p className="mt-1 text-sm text-muted">
        Anime Art Academy&apos;s video lessons are made by working Japanese animators, illustrators and manga artists, from faces and bodies to colouring.
        Send in your drawings and the same instructors reply in English, with corrections drawn on your work.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <AcademyLink source={source} className="btn-outline inline-flex">Try the free taster course →</AcademyLink>
        <Link href="/learn-to-draw-anime" className="text-sm text-violet hover:underline">How it works, as a 16-panel manga</Link>
      </div>
      <AcademyCoupon className="mt-2 text-muted" />
      <p className="mt-2 text-[11px] text-muted">AniLumi earns a commission if you buy a course through this link.</p>
      </div>
    </aside>
  );
}
