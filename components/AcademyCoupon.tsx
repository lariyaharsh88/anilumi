"use client";
import { useEffect, useState } from "react";
import { academyCoupon } from "@/lib/affiliate";

/**
 * Anime Art Academy's current coupon (lib/affiliate.ts academyCoupon). Pages are stored as static copies, so the code
 * is checked again in the browser: a copy rendered during the sale still shows the right code after it ends.
 */
export default function AcademyCoupon({ className = "" }: { className?: string }) {
  const [c, setC] = useState(() => academyCoupon(Date.now()));
  useEffect(() => setC(academyCoupon(Date.now())), []);
  return (
    <p className={`text-sm ${className}`}>
      🎟️ <strong className="text-ink">{c.off}% off</strong> {c.until ? `in the holiday sale until ${c.until}` : "for AniLumi readers"}: use code{" "}
      <code className="rounded bg-white/[.08] px-1.5 py-0.5 font-semibold text-ink">{c.code}</code> at checkout on subscriptions and lesson packs
      {c.until ? " (bundles are already 20% off, no code needed)" : ""}.
    </p>
  );
}
