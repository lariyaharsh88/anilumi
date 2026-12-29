import type { Metadata } from "next";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import JsonLd from "@/components/JsonLd";
import Faq, { type FaqItem } from "@/components/Faq";
import { AcademyLink } from "@/components/DrawPromo";
import AcademyCoupon from "@/components/AcademyCoupon";
import { HeadSteps, Proportions } from "@/components/DrawGuideDiagrams";
import { webPage } from "@/lib/ld";
import { fitDescription } from "@/lib/titles";

/**
 * How to draw anime: a beginner's guide (head construction, proportions, eyes, hair, colouring, practice), with the
 * sponsored Anime Art Academy section (affiliate partner since 6 Dec 2026) below it, labelled as such. The guide is our
 * own writing and diagrams (components/DrawGuideDiagrams.tsx); the manga is the school's promo, which partners may use.
 * Indexed since 14 Dec 2026: the page answers "how to draw anime" (27K searches a month in the US, 5.4K in India;
 * Keyword Planner, Dec 2026) on its own; the course links carry rel="sponsored". Upgraded from a sponsor-only page.
 */
export const metadata: Metadata = {
  title: "How to Draw Anime: A Step-by-Step Guide for Beginners",
  description: fitDescription("How to draw an anime face and body step by step: the head shape, where the eyes go, hair in clumps, body proportions in head-heights, simple cel shading, a 4-week practice plan and the mistakes beginners make."),
  alternates: { canonical: "/learn-to-draw-anime" },
  // The top of the school's manga as the link preview (WhatsApp, Telegram, X): 1200x630 JPEG, well under 300 KB.
  openGraph: { images: [{ url: "/partners/anime-art-academy-og.jpg", width: 1200, height: 630, alt: "Become the main character of your own anime art adventure: a manga about Anime Art Academy" }] },
  twitter: { card: "summary_large_image", images: ["/partners/anime-art-academy-og.jpg"] },
};

const TOOLS: [string, string][] = [
  ["Pencil and paper", "Any HB pencil and plain printer paper is enough to start. Draw light guide lines, then go over the lines you keep with a darker pencil or pen."],
  ["A free drawing app", "MediBang Paint and ibisPaint X are free on phones and tablets, and Krita is free on computers. All three have layers, so guide lines can sit on their own layer and be hidden later."],
  ["A stylus, if you draw on a screen", "A finger works for sketching, but any cheap capacitive stylus gives far cleaner lines. A drawing tablet can wait until you know you'll keep going."],
];

const FACE_TIPS: [string, string][] = [
  ["Eyes sit halfway down the head", "Beginners put them too high and leave no room for the forehead. Measure from the top of the skull to the chin: the eye line is in the middle."],
  ["One eye-width between the eyes", "The gap between the eyes is about the width of one eye. Closer reads as cross-eyed, wider reads as a fish."],
  ["The upper lash line does the work", "Make the top line of the eye thick and dark, the lower lid a light tick. The iris is a tall oval that tucks under the upper lid, with one big and one small white highlight on the same side of both eyes."],
  ["Nose and mouth stay small", "A short stroke or a little shadow is the whole nose; the mouth is one line about halfway between the nose and the chin. Open it into a shape only for expressions."],
  ["Ears line up with the eyes and nose", "Seen from the front, the top of the ear is level with the eye line and the bottom with the nose line."],
  ["Hair starts above the skull", "Draw the hairline on the skull, then build the hair outward in clumps that end in points. Hair has volume: the outline sits clearly outside the circle you drew in step 1."],
];

const EXPRESSIONS: [string, string][] = [
  ["Happy", "Eyes closed into upward arcs, mouth open in a wide D shape."],
  ["Angry", "Brows angled down toward the nose, iris smaller, mouth a tight line or bared teeth."],
  ["Sad", "Inner ends of the brows raised, eyes glossy with extra highlights, mouth a small downturned curve."],
  ["Surprised", "Brows high, iris shrunk to a dot in a big white eye, mouth a small open oval."],
  ["Embarrassed", "Diagonal blush lines across the cheeks, eyes looking away, a wavy mouth."],
];

const COLOUR_STEPS: [string, string][] = [
  ["Flat colours first", "Fill skin, hair, eyes and clothes with one flat colour each, on a layer under your line art."],
  ["Pick one light source", "Decide where the light comes from, for example top left, and keep every shadow on the opposite side."],
  ["One shadow tone (cel shading)", "On a new layer, add a single darker tone with hard edges: under the hair fringe, under the chin, inside the collar and folds. This flat, hard-edged shadow is the classic TV-anime look."],
  ["Highlights last", "A band of light across the hair, the white highlights in the eyes, a small shine on the lips or nose if you like. Less is more."],
];

const PLAN: [string, string][] = [
  ["Week 1: heads", "Draw 5 front-view heads a day using the four steps above, then the same head turned a little to one side."],
  ["Week 2: eyes and expressions", "Fill a page with eyes from different shows, then draw one head with all five expressions."],
  ["Week 3: bodies", "Stick figures on the head-height grid first, then add simple shapes for the chest, hips and limbs. Copy poses from screenshots."],
  ["Week 4: a full character", "Pick a character you like, draw them head to toe from a reference, then colour them with one shadow tone."],
];

const MISTAKES: [string, string][] = [
  ["The forehead is too small", "Usually because the eyes are too high or the hair was drawn on the skull line instead of above it."],
  ["The face looks flat from the side", "In a three-quarter view the far eye is narrower and closer to the edge of the face, and the centre line curves around the head."],
  ["Every line is the same weight", "Press harder (or use a bigger brush) for outer contours and shadow sides, lighter for inner details like hair strands and clothing folds."],
  ["The neck is a stick", "Anime necks are slim but they start under the ear and the back of the skull, not from the chin."],
  ["Copying without looking at structure", "Tracing is fine for learning, but notice where the eye line and chin fall on the art you copy, then use that on your own drawings."],
];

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
  { q: "How do I start drawing anime as a beginner?", a: "Start with the head: a circle for the skull, a jaw to a pointed chin, an eye line halfway down and a nose line below it. Draw five heads a day for a week before moving on to eyes, expressions and then bodies. Drawing from screenshots of characters you like is a good way to practise." },
  { q: "How many heads tall is an anime character?", a: "Chibi characters are about 2 to 3 heads tall, teenagers about 6 to 7 and adults about 7 to 8. Action shows often stretch adults to 8 heads or more; cute or comedy styles use bigger heads." },
  { q: "How do you draw anime eyes?", a: "Place them on the eye line halfway down the head, one eye-width apart. Draw a thick upper lash line, a light lower lid tick, and a tall oval iris tucked under the upper lid, with a large and a small white highlight on the same side of both eyes." },
  { q: "Can I learn to draw anime for free?", a: "Yes. Pencil and paper, free apps like MediBang Paint, ibisPaint X or Krita, and practice from reference are enough to learn the basics. A course helps mainly through feedback on your own drawings." },
  { q: "Is Anime Art Academy free?", a: "There's a free taster course with two lessons and personal feedback from an instructor, and free sample lectures on every course. The full courses are paid: monthly subscriptions or one-time lesson packs." },
  { q: "How much does Anime Art Academy cost?", a: "The school's own promo manga quotes a subscription of $47 a month, roughly ₹4,000 at current exchange rates before any card or currency-conversion fees. There's no separate India pricing yet. Check the school's site for current prices before you buy." },
  { q: "Who teaches the lessons?", a: "Working Japanese professionals: animators, illustrators and manga artists. The same instructors give the personal advice on your drawings, in English." },
  { q: "Is it good for complete beginners?", a: "Yes. The lessons start with the basics of drawing faces and bodies, and the feedback means you're not left guessing what went wrong. If you only want to try anime drawing casually, start with the free taster course first." },
  { q: "Who runs Anime Art Academy?", a: "It's an online school based in Tokyo, founded by Takaya Tanoura. It has partnered with MyAnimeList for about four years and with the drawing app MediBang Paint for about three." },
  { q: "Does AniLumi get paid for this page?", a: "Only for the Anime Art Academy section: if you buy a course through those links, AniLumi earns a commission, at no extra cost to you. The drawing guide itself isn't sponsored." },
];

export default function LearnToDrawAnime() {
  return (
    <div className="container-x pb-8">
      <JsonLd data={webPage("WebPage", "/learn-to-draw-anime", "How to draw anime: a step-by-step guide for beginners", "How to draw an anime face and body step by step, with proportions, colouring and a practice plan.")} />
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/learn-to-draw-anime", label: "How to draw anime" }]}
        eyebrow="✏️ Drawing guide"
        title={<>How to draw anime: <span className="text-gradient">step by step</span></>}
        subtitle="The head, the eyes, the hair, the body and simple colouring, in the order that's easiest to learn. All you need is a pencil or a free drawing app."
        hue={350}
      >
        <nav className="mt-5 flex flex-wrap gap-2 text-sm" aria-label="On this page">
          <a href="#head" className="chip">The head</a>
          <a href="#eyes" className="chip">Eyes and face</a>
          <a href="#body" className="chip">Body proportions</a>
          <a href="#colour" className="chip">Colouring</a>
          <a href="#practice" className="chip">4-week plan</a>
          <a href="#courses" className="chip">Courses</a>
        </nav>
      </PageHero>

      <section className="reveal mt-10" aria-labelledby="tools-h">
        <h2 id="tools-h" className="h-section mb-3">What you need</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {TOOLS.map(([t, d]) => (
            <li key={t} className="card p-4">
              <p className="font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="head" className="reveal mt-10 scroll-mt-24" aria-labelledby="head-h">
        <h2 id="head-h" className="h-section mb-1">Draw an anime head in 4 steps</h2>
        <p className="mb-4 text-sm text-muted">Draw the dashed guide lines lightly (or on their own layer) and erase them at the end.</p>
        <HeadSteps />
      </section>

      <section id="eyes" className="reveal mt-10 scroll-mt-24" aria-labelledby="eyes-h">
        <h2 id="eyes-h" className="h-section mb-3">Eyes, face and hair: where things go</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FACE_TIPS.map(([t, d]) => (
            <li key={t} className="card p-4">
              <p className="font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ul>
        <h3 className="mt-6 mb-2 font-semibold text-ink">Five expressions from the same face</h3>
        <p className="mb-3 text-sm text-muted">Expressions are mostly the brows and the mouth; the head shape stays the same.</p>
        <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {EXPRESSIONS.map(([t, d]) => (
            <div key={t} className="rounded-lg border border-line/60 px-3 py-2 text-sm">
              <dt className="font-semibold text-ink">{t}</dt>
              <dd className="text-muted">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="body" className="reveal mt-10 scroll-mt-24" aria-labelledby="body-h">
        <h2 id="body-h" className="h-section mb-1">Body proportions, measured in heads</h2>
        <p className="mb-4 text-sm text-muted">Use the height of the head as your ruler. Bigger heads read younger and cuter; longer bodies read older and cooler.</p>
        <Proportions />
      </section>

      <section id="colour" className="reveal mt-10 scroll-mt-24" aria-labelledby="colour-h">
        <h2 id="colour-h" className="h-section mb-3">Colour it like TV anime</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COLOUR_STEPS.map(([t, d], i) => (
            <li key={t} className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step {i + 1}</p>
              <p className="mt-1 font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="practice" className="reveal mt-10 scroll-mt-24" aria-labelledby="practice-h">
        <h2 id="practice-h" className="h-section mb-3">A 4-week practice plan (15-20 minutes a day)</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {PLAN.map(([t, d]) => (
            <li key={t} className="card p-4">
              <p className="font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-muted">
          Need references? <Link href="/characters" className="text-violet hover:underline">Browse characters</Link> and pause on a clear front-facing shot.
        </p>
      </section>

      <section className="reveal mt-10" aria-labelledby="mistakes-h">
        <h2 id="mistakes-h" className="h-section mb-3">Beginner mistakes and quick fixes</h2>
        <ul className="space-y-2">
          {MISTAKES.map(([t, d]) => (
            <li key={t} className="rounded-lg border border-line/60 px-3 py-2 text-sm">
              <strong className="text-ink">{t}.</strong> <span className="text-muted">{d}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="courses" className="mt-14 scroll-mt-24 border-t border-line pt-8" aria-labelledby="courses-h">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">✏️ Sponsored partner</p>
        <h2 id="courses-h" className="h-section mt-1 mb-2">Want feedback on your drawings? Anime Art Academy</h2>
        <p className="text-sm text-muted">
          Practising alone, it&rsquo;s hard to see what&rsquo;s off. Anime Art Academy is an online school whose lessons are made by working Japanese animators, illustrators and manga artists, who also correct your drawings, in English.
        </p>
        <p className="mt-3 rounded-lg border border-line/60 px-3 py-2 text-xs text-muted">
          <strong className="text-ink">Sponsored.</strong> AniLumi earns a commission if you buy a course through the links in this section, at no extra cost to you. The guide above is our own and isn&apos;t paid for; the details below come from the school.
        </p>
        <p className="mt-4">
          <AcademyLink source="feature-hero" className="btn-primary inline-flex">Try the free taster course →</AcademyLink>
        </p>
        <AcademyCoupon className="mt-3 text-muted" />
      </section>

      <section id="manga" className="reveal mt-8 scroll-mt-24" aria-labelledby="manga-h">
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
        <AcademyCoupon className="mt-3 text-muted" />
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
