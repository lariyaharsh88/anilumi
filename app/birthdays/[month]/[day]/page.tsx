import { fitDescription, fitTitle } from "@/lib/titles";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { birthdaysOn, parseBdParams, bdLabel, bdPath, zodiacOf } from "@/lib/birthdays";
import BirthdayView from "@/components/BirthdayView";

// Rendered on first request and refreshed daily (premieres come from AniList via the cache); invalid dates 404
// in parseBdParams. All 366 dates are in the sitemap, so the cache warm-up renders them ahead of visitors.
export const revalidate = 86400;
export async function generateStaticParams() { return []; }

type Props = { params: Promise<{ month: string; day: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month, day } = await params;
  const p = parseBdParams(month, day);
  if (!p) notFound();
  const { characters, people } = birthdaysOn(p.m, p.d);
  // Searches look like "october 26 anime birthdays": lead with the date, then the most famous names.
  const top = characters.slice(0, 2).map((c) => c.n);
  const more = characters.length - top.length;
  return {
    // Two names when they fit Google's width, else one, else the count.
    title: characters.length
      ? fitTitle([
        `${bdLabel(p.m, p.d)} Anime Birthdays: ${top.join(", ")}${more > 0 ? ` & ${more} More` : ""}`,
        `${bdLabel(p.m, p.d)} Anime Birthdays: ${top[0]}${characters.length > 1 ? ` & ${characters.length - 1} More` : ""}`,
        `${bdLabel(p.m, p.d)} Anime Birthdays (${characters.length} Character${characters.length === 1 ? "" : "s"})`,
      ])
      : `${bdLabel(p.m, p.d)} Anime Birthdays: Characters & Voice Actors`,
    description: fitDescription(`Anime characters born on ${bdLabel(p.m, p.d)}${characters[0] ? `: ${characters.slice(0, 4).map((c) => `${c.n} (${c.t})`).join(", ")}${characters.length > 4 ? ` and ${characters.length - 4} more` : ""}` : ""}${people.length ? `, plus ${people.length} voice actor${people.length === 1 ? "" : "s"} with the same birthday` : ""}. Ages, heights, voice actors and the ${zodiacOf(p.m, p.d).name} sign, with the anime each character is from.`),
    alternates: { canonical: bdPath(p.m, p.d) },
    // 29 Nov 2026: the 364 date pages brought 399 views in 28 days between them (best page 12); the month pages,
    // the hub and the birthday-twin tool stay indexed (lib/indexing.ts, character cut, same reason).
    robots: { index: false, follow: true },
  };
}

export default async function BirthdayDate({ params }: Props) {
  const { month, day } = await params;
  const p = parseBdParams(month, day);
  if (!p) notFound();
  return <BirthdayView m={p.m} d={p.d} {...birthdaysOn(p.m, p.d)} />;
}
