import AmazonLink from "@/components/AmazonLink";
import AffiliateNote from "@/components/AffiliateNote";
import type { Store } from "@/lib/affiliate";

/**
 * Compact Amazon merch row (figures, posters, apparel, manga). Every link is store-aware (AmazonLink: amazon.in for
 * India, amazon.com elsewhere) and AffiliateNote also loads OneLink, which sends other countries' amazon.com clicks
 * to their own store. `store` sets the store the page is rendered with ("in" on the India pages, whose readers are
 * almost all in India), before the browser has checked.
 */
export default function MerchBlock({ name, show, source, manga = true, store, className = "" }: { name: string; show?: string | null; source: string; manga?: boolean; store?: Store; className?: string }) {
  const franchise = show || name;
  return (
    <section className={`card p-4 ${className}`} aria-label={`${name} figures and merch`}>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{name} figures &amp; merch</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <AmazonLink store={store} query={`${name}${show && show !== name ? ` ${show}` : ""} figure`} dept="toys" source={`${source}-figure`} className="btn-outline">🧸 {name} figures</AmazonLink>
        <AmazonLink store={store} query={`${franchise} poster`} dept="all" source={`${source}-poster`} className="btn-outline">🖼️ {franchise} posters</AmazonLink>
        <AmazonLink store={store} query={`${franchise} t-shirt`} dept="all" source={`${source}-apparel`} className="btn-outline">👕 {franchise} apparel</AmazonLink>
        {manga && <AmazonLink store={store} query={`${franchise} manga`} source={`${source}-manga`} className="btn-outline">📚 {franchise} manga</AmazonLink>}
      </div>
      <AffiliateNote className="mt-2" />
    </section>
  );
}
