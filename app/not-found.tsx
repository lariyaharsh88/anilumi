import Link from "@/components/Link";
import type { Metadata } from "next";

// Its own title: the site default it used before is also the homepage's old title, so GA4 mixed 404s into "/" (Dec 2026).
// Next adds its own "noindex" tag, but the layout's `robots: INDEX` was still printed next to it ("index, follow"):
// two conflicting robots tags (29 Dec 2026). Setting it here replaces the layout's.
export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <div className="container-x py-24 text-center">
      <p className="text-6xl font-black text-accent">404</p>
      <h1 className="mt-2 text-2xl font-bold">That page wandered off into another isekai.</h1>
      <p className="mt-2 text-muted">The title may have been renamed or removed from the catalogue.</p>
      <div className="mt-6 flex justify-center gap-3"><Link href="/" className="btn-primary">Home</Link><Link href="/search" className="btn-outline">Search</Link><Link href="/random" prefetch={false} className="btn-outline">Random anime 🎲</Link></div>
    </div>
  );
}
