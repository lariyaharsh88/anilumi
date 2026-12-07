import type { Metadata } from "next";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import JsonLd from "@/components/JsonLd";
import Faq, { type FaqItem } from "@/components/Faq";
import { AcademyLink } from "@/components/DrawPromo";
import { webPage } from "@/lib/ld";
import { fitDescription } from "@/lib/titles";

/**
 * Sponsored feature page for Anime Art Academy (affiliate partner since 6 Dec 2026), built around the school's own
 * 16-panel promo manga, which partners may use. Kept out of search for now (noindex, not in the sitemap): it is a
 * paid placement, and the site is still in the index clean-up started on 29 Nov. Readers reach it from the
 * sponsored box on character pages and from channel posts.
 */
export const metadata: Metadata = {
  title: "Learn to Draw Anime from Japanese Pros: Anime Art Academy (Sponsored)",
  description: fitDescription("Anime Art Academy is an online drawing school whose video lessons are made by working Japanese animators, illustrators and manga artists, with personal feedback in English. How it works, what it costs and the free taster course."),
  alternates: { canonical: "/learn-to-draw-anime" },
  robots: { index: false, follow: true },
  // The top of the school's manga as the link preview (WhatsApp, Telegram, X): 1200x630 JPEG, well under 300 KB.
  openGraph: { images: [{ url: "/partners/anime-art-academy-og.jpg", width: 1200, height: 630, alt: "Become the main character of your own anime art adventure: a manga about Anime Art Academy" }] },
  twitter: { card: "summary_large_image", images: ["/partners/anime-art-academy-og.jpg"] },
};

const FEATURES: [string, string, string][] = [
  ["🎌", "Taught by working Japanese pros", "The lessons are made by animators, illustrators and manga artists who work in Japan's anime and manga industry, and taught in English."],
  ["✍️", "Red-pen corrections on your drawings", "Send in what you draw and an instructor replies with written advice and corrections drawn directly on your work. There's no limit on how often you ask."],
  ["🧩", "Step by step, from the basics", "Video lessons go from faces and bodies through to colouring, so beginners can start at the start and more confident artists can skip ahead."],
  ["🌏", "Online, at your own pace", "Watch the lessons whenever suits you, on your phone or laptop, from anywhere in the world, India included."],
];

const STEPS: [string, string][] = [
  ["Start with the free taster course", "Two lessons plus personal feedback from an instructor, free. It's the quickest way to see whether the teaching style suits you."],
  ["Pick a course or a monthly plan", "There are monthly subscriptions and one-time lesson packs. The school doesn't charge a sign-up fee."],
  ["Draw, send it in, get corrections", "Submit your drawings from the lessons and get advice back in English, with the fixes drawn onto your work."],
];

const faq: FaqItem[] = [
  { q: "Is Anime Art Academy free?", a: "There's a free taster course with two lessons and personal feedback from an instructor, and free sample lectures on every course. The full courses are paid: monthly subscriptions or one-time lesson packs." },
  { q: "How much does Anime Art Academy cost?", a: "The school's own promo manga quotes a subscription of $47 a month, roughly ₹4,000 at current exchange rates before any card or currency-conversion fees. There's no separate India pricing yet. Check the school's site for current prices before you buy." },
  { q: "Who teaches the lessons?", a: "Working Japanese professionals: animators, illustrators and manga artists. The same instructors give the personal advice on your drawings, in English." },
  { q: "Is it good for complete beginners?", a: "Yes. The lessons start with the basics of drawing faces and bodies, and the feedback means you're not left guessing what went wrong. If you only want to try anime drawing casually, start with the free taster course first." },
  { q: "Who runs Anime Art Academy?", a: "It's an online school based in Tokyo, founded by Takaya Tanoura. It has partnered with MyAnimeList for about four years and with the drawing app MediBang Paint for about three." },
  { q: "Does AniLumi get paid for this page?", a: "Yes. This is a sponsored page: if you buy a course through our links, AniLumi earns a commission, at no extra cost to you. That's how we keep the rest of the site free." },
];

export default function LearnToDrawAnime() {
  return (
    <div className="container-x pb-8">
      <JsonLd data={webPage("WebPage", "/learn-to-draw-anime", "Learn to draw anime from Japanese pros: Anime Art Academy")} />
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/learn-to-draw-anime", label: "Learn to draw anime" }]}
        eyebrow="✏️ Sponsored partner"
        title={<>Learn to draw anime <span className="text-gradient">from Japanese pros</span></>}
        subtitle="Anime Art Academy is an online drawing school whose lessons are made by working Japanese animators, illustrators and manga artists, who also correct your drawings, in English."
        hue={350}
      >
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <AcademyLink source="feature-hero" className="btn-primary inline-flex">Try the free taster course →</AcademyLink>
          <a href="#manga" className="text-sm text-violet hover:underline">Read the 16-panel manga first</a>
        </div>
      </PageHero>

      <p className="mt-4 rounded-lg border border-line/60 px-3 py-2 text-xs text-muted">
        <strong className="text-ink">Sponsored.</strong> AniLumi earns a commission if you buy a course through the links on this page, at no extra cost to you. Everything below comes from the school itself; we don&apos;t sell rankings or reviews.
      </p>

      <section id="manga" className="reveal mt-10 scroll-mt-24" aria-labelledby="manga-h">
        <h2 id="manga-h" className="h-section mb-1">How it works, as a manga</h2>
        <p className="mb-4 text-sm text-muted">
          A 16-panel comic by artist Yoko Sanri (さんりようこ) for Anime Art Academy. <span className="hidden md:inline">Japanese style: start at the top right and read down each column, right to left. The panels are numbered.</span><span className="md:hidden">Shown here panel by panel, in reading order.</span>
        </p>
        {/* Phones get the panels one under another in reading order; the full page is too small to read there. */}
        <img
          src="/partners/anime-art-academy-manga-strip.webp"
          width={261}
          height={3473}
          loading="lazy"
          decoding="async"
          alt="16-panel manga: a student who thinks nothing he draws comes out right finds that his classmate has got much better at drawing since joining Anime Art Academy, an online school taught by Japanese pros with advice in English. He signs up for the free lessons."
          className="mx-auto w-full max-w-sm rounded-lg border border-line md:hidden"
        />
        <a href="/partners/anime-art-academy-manga.webp" target="_blank" className="hidden md:block" title="Open the manga full size">
          <img
            src="/partners/anime-art-academy-manga.webp"
            width={1200}
            height={1027}
            loading="lazy"
            decoding="async"
            alt="16-panel manga, read from the top right panel down: a student who thinks nothing he draws comes out right finds that his classmate has got much better at drawing since joining Anime Art Academy, an online school taught by Japanese pros with advice in English. He signs up for the free lessons."
            className="w-full rounded-lg border border-line bg-white"
          />
        </a>
        <p className="mt-4 text-sm">
          <AcademyLink source="feature-manga" className="btn-outline inline-flex">Start your own anime art adventure: free taster course →</AcademyLink>
        </p>
      </section>

      <section className="reveal mt-10" aria-labelledby="why-h">
        <h2 id="why-h" className="h-section mb-3">What makes it different</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map(([icon, t, d]) => (
            <li key={t} className="card p-4">
              <p className="font-semibold text-ink"><span aria-hidden className="mr-2">{icon}</span>{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="reveal mt-10" aria-labelledby="steps-h">
        <h2 id="steps-h" className="h-section mb-3">How to get started</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step {i + 1}</p>
              <p className="mt-1 font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4">
          <AcademyLink source="feature-steps" className="btn-primary inline-flex">Try the free taster course →</AcademyLink>
        </p>
      </section>

      <Faq items={faq} />

      <p className="mt-8 flex flex-wrap gap-2 text-sm">
        <Link href="/characters" className="chip">Find a character to draw</Link>
        <Link href="/anime-quiz" className="chip">Anime quiz</Link>
        <Link href="/advertise" className="chip">Partner with AniLumi</Link>
      </p>
    </div>
  );
}
