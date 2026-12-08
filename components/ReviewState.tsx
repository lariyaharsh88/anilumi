"use client";
import { usePathname } from "next/navigation";
import { reviewedOn } from "@/lib/reviews";
import CheckedBy from "@/components/CheckedBy";

/**
 * For bylines that aren't told their page (MadeBy without `path`): the page's review state from data/reviews.json,
 * looked up by the current path. usePathname is set during the server render too, so the static HTML is right.
 */
export function NotCheckedYet() {
  const path = usePathname();
  return path && reviewedOn(path) ? null : <> Not yet checked end to end by a person.</>;
}

export function CheckedLine({ className = "" }: { className?: string }) {
  const path = usePathname();
  const date = path ? reviewedOn(path) : null;
  return date ? <CheckedBy date={date} className={className} /> : null;
}
