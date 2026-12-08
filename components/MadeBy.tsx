import Link from "@/components/Link";
import { AUTHOR } from "@/lib/author";
import { reviewedOn } from "@/lib/reviews";
import CheckedBy from "@/components/CheckedBy";
import { NotCheckedYet, CheckedLine } from "@/components/ReviewState";

/**
 * Who compiles a page and how: the person, that it was drafted with an AI assistant, the method in one line, and when
 * its sources were last cross-checked. With `path`, a page a person has reviewed (data/reviews.json) shows "Checked by
 * <author> on <date>"; every other page says it has not been checked end to end by a person yet (see /how-we-check).
 */
export default function MadeBy({ method, date, path, className = "" }: { method: string; date?: string | null; path?: string; className?: string }) {
  const when = date ? new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : null;
  const reviewed = path ? reviewedOn(path) : null;
  return (
    <div className={className}>
      <p className="text-xs text-muted">
        Compiled by <Link href={AUTHOR.path} rel="author" className="text-ink/90 underline decoration-line underline-offset-2 hover:text-violet-2">{AUTHOR.name}</Link>, drafted with an AI assistant. {method}{when ? ` Sources last cross-checked ${when}.` : ""}{path ? (reviewed ? "" : " Not yet checked end to end by a person.") : <NotCheckedYet />} <Link href="/how-we-check" className="underline decoration-line underline-offset-2 hover:text-ink">How we check</Link>
      </p>
      {path ? reviewed && <CheckedBy date={reviewed} className="mt-1" /> : <CheckedLine className="mt-1" />}
    </div>
  );
}
