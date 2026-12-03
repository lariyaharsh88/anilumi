import type { Metadata } from "next";
import Link from "@/components/Link";
import PageHero from "@/components/PageHero";
import DubWidgetBuilder from "@/components/DubWidgetBuilder";
import { hindiDubbed, statusSlugs, hindiStatus } from "@/lib/hindidub";
import { site } from "@/lib/site";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Free Hindi Dub Status Widget for Your Site",
  description: "Add an 'Is it in Hindi?' box to your anime blog or fan site: official Hindi, Tamil and Telugu dub status for any show, kept up to date by AniLumi.",
  alternates: { canonical: "/hindi-dub/widget" },
  // A tool for site owners, not an answer page: kept out of the index.
  robots: { index: false, follow: true },
};

/** Copy-paste "Is it in Hindi?" widget for bloggers and fan sites (app/embed/hindi-dub/[slug]). */
export default function DubWidgetPage() {
  const options = [
    ...hindiDubbed().map((d) => ({ s: d.s, t: d.t, yes: true })),
    ...statusSlugs().flatMap((s) => { const st = hindiStatus(s); return st ? [{ s, t: st.t, yes: false }] : []; }),
  ];
  return (
    <div className="container-x pb-8">
      <PageHero
        crumbs={[{ href: "/", label: "Home" }, { href: "/hindi-dub", label: "Hindi dubbed anime" }, { href: "/hindi-dub/widget", label: "Widget" }]}
        eyebrow="🧩 For site owners"
        title={<>Add an <span className="text-gradient">&ldquo;Is it in Hindi?&rdquo;</span> box to your site</>}
        subtitle="Free for anime blogs, fan sites and forums. Shows whether a show has an official Hindi dub, where it streams, and Tamil and Telugu too. It updates by itself whenever our list does."
      />
      <section className="pt-8"><DubWidgetBuilder options={options} site={site.url} /></section>
      <section className="card mt-10 p-4 text-sm text-ink/85">
        <h2 className="mb-2 text-base font-semibold text-ink">How it works</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Each status comes from the same checked list as <Link href="/hindi-dub" className="text-violet hover:underline">our Hindi dub list</Link>: the platform&rsquo;s own page, the licensor&rsquo;s announcement or Indian anime news. Fan lists never count.</li>
          <li>The box is a small page with no ads, tracking or cookies, and it loads lazily, so it won&rsquo;t slow your page down.</li>
          <li>Please keep the one-line credit under it. That&rsquo;s the only thing we ask.</li>
        </ul>
      </section>
    </div>
  );
}
