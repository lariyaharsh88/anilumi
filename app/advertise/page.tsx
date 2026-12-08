import { fitDescription } from "@/lib/titles";
import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import PartnerForm from "@/components/PartnerForm";
import Faq from "@/components/Faq";
import Link from "@/components/Link";
import { dbEnabled } from "@/lib/db";
import { site } from "@/lib/site";
import { hindiDubbed } from "@/lib/hindidub";
import { dubShows } from "@/lib/dubschedule";
import kit from "@/data/media-kit.json";

export const metadata: Metadata = {
  title: "Advertise on AniLumi: Reach India's Hindi Anime Fans",
  description: fitDescription("Sponsor India's Hindi anime dub tracker: placements on the Hindi, Tamil and Telugu dub pages, launch weeks for new Hindi dubs, WhatsApp and Telegram posts. Prices in ₹."),
  alternates: { canonical: "/advertise" },
};

type Kit = typeof kit & { monthlyPageviews: number | null; indiaShare: number | null; mobileShare: number | null; whatsappFollowers: number | null; telegramMembers: number | null; digestSubscribers: number | null };
const K = kit as Kit;
const n = (x: number) => x.toLocaleString("en-IN");

/** Pages a dub-hub sponsor appears on. */
const HUB_PAGES: [string, string][] = [["/hindi-dub", "Hindi dub list"], ["/hi/hindi-dub", "Hindi dub list, in Hindi"], ["/tamil-dub", "Tamil dub list"], ["/telugu-dub", "Telugu dub list"], ["/dub-schedule", "Dub schedule"]];

const OFFERS = [
  ["📅", "Season and schedule sponsorships", "Your brand on the weekly schedule, season charts and premiere previews fans check every week."],
  ["🎯", "Title-level placements", "Appear next to the anime your audience is watching: anime pages, episode pages, watch orders."],
  ["🤝", "Affiliate partnerships", "Streaming services, manga stores, merch and figures, with clear, honest placement."],
  ["📰", "Newsletter features", "A spot in the Friday digest of new episodes and premieres."],
];

export default function Advertise() {
  const dubbed = hindiDubbed().length;
  const scheduled = dubShows().length;
  const facts = [
    { value: `~${K.indiaDubShare}%`, label: `of page visits go to Hindi, Tamil & Telugu dub pages (${K.period})` },
    { value: n(dubbed), label: "anime tracked with an official Hindi dub" },
    ...(K.monthlyPageviews ? [{ value: n(K.monthlyPageviews), label: `pageviews in ${K.period}` }] : []),
    ...(K.indiaShare ? [{ value: `${K.indiaShare}%`, label: "of visitors are in India" }] : []),
  ];
  const reach = [
    K.whatsappFollowers ? `${n(K.whatsappFollowers)} WhatsApp channel followers` : null,
    K.telegramMembers ? `${n(K.telegramMembers)} Telegram members` : null,
    K.digestSubscribers ? `${n(K.digestSubscribers)} email digest subscribers` : null,
    K.mobileShare ? `${K.mobileShare}% of visits on mobile` : null,
  ].filter(Boolean);

  return (
    <div className="container-x pb-8">
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/advertise", label: "Advertise" }]}
        eyebrow="🇮🇳 Partner with us"
        title={<>Reach India&apos;s <span className="text-gradient">Hindi anime fans</span></>}
        subtitle={`${site.name} keeps India's list of anime with official Hindi, Tamil and Telugu dubs: which shows have one, where they stream and when new episodes land. That is what most of our readers come for.`}
        facts={facts}
        hue={30}
      />

      <p className="mt-6 max-w-3xl text-sm text-ink/85" lang="hi">हिंदी में एनीमे देखने वाले भारतीय फैंस तक पहुँचिए: डब लिस्ट, डब शेड्यूल और WhatsApp/Telegram चैनल पर।</p>

      <section className="mt-10" aria-labelledby="audience-h">
        <h2 id="audience-h" className="h-section mb-3">Who reads AniLumi</h2>
        <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-ink/85">
          <li>Fans in India looking for anime in Hindi, Tamil and Telugu: about {K.indiaDubShare}% of page visits in {K.period} went to the dub pages ({K.source}).</li>
          <li>Families too: the Doraemon and Shinchan Hindi pages are among the most visited.</li>
          <li>Readers who act on what they find: the dub list sends them to Crunchyroll, Netflix, Prime Video, JioHotstar and YouTube, and we count those clicks per service.</li>
          <li>{n(dubbed)} anime with an official Hindi dub and {n(scheduled)} shows on the dub schedule, checked against the platforms&apos; own pages.</li>
          {reach.length > 0 && <li>{reach.join(" · ")}.</li>}
        </ul>
        <p className="mt-3 text-xs text-muted">Ask for the media kit for the latest month&apos;s numbers by page.</p>
      </section>

      <section className="mt-10" aria-labelledby="rates-h">
        <h2 id="rates-h" className="h-section mb-3">Packages and prices</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {K.packages.map((p) => (
            <div key={p.name} className="card p-4">
              <p className="font-semibold text-ink">{p.name}</p>
              <p className="mt-0.5 text-sm font-semibold text-violet-2">{p.price}</p>
              <p className="mt-1 text-sm text-muted">{p.what}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          A dub-hub sponsor appears on {HUB_PAGES.map(([href, label], i) => <span key={href}>{i ? ", " : ""}<Link href={href} className="underline decoration-line underline-offset-2 hover:text-ink">{label}</Link></span>)}. Every paid placement is labelled.
        </p>
      </section>

      <section className="mt-10" aria-label="Other ways to work together">
        <h2 className="h-section mb-3">Other ways to work together</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {OFFERS.map(([icon, t, d]) => (
            <div key={t} className="card p-4"><p className="font-semibold text-ink"><span aria-hidden className="mr-2">{icon}</span>{t}</p><p className="mt-1 text-sm text-muted">{d}</p></div>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="form-h">
        <h2 id="form-h" className="h-section mb-3">Send an enquiry</h2>
        {dbEnabled() ? <PartnerForm /> : <p className="card p-4 text-sm text-muted">Enquiries are temporarily closed. Please check back soon.</p>}
      </section>
      <Faq items={[
        { q: "Who visits AniLumi?", a: `Mostly anime fans in India looking for shows in Hindi, Tamil and Telugu: about ${K.indiaDubShare}% of page visits in ${K.period} went to the dub pages. Others check release dates, watch orders and filler lists.` },
        { q: "How much does it cost?", a: `${K.packages.filter((p) => p.price !== "commission").map((p) => `${p.name}: ${p.price}`).join("; ")}. Affiliate deals are commission only.` },
        { q: "Do you label sponsored content?", a: "Yes. Paid placements, channel posts and affiliate links are always marked, and we don't sell rankings, scores or what a guide says." },
        { q: "What do you not accept?", a: "Gambling and betting, adult content, piracy or illegal streaming, and anything misleading or unsuitable for younger readers." },
      ]} />
    </div>
  );
}
