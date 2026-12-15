import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles, ShieldCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollectionGrid } from "@/components/art-gallery";
import { StorefrontGrid } from "@/components/storefront";
import { PAYHIP_STORE_URL, pageHead, heroImage } from "@/lib/art-content";
import { storefrontProducts } from "@/lib/storefront-content";

export const Route = createFileRoute("/shop")({
  head: () => pageHead("The AVP Store", "Discover digital art editions, cinematic wallpapers and collectible visual worlds from Art Visionary Pixel."),
  component: Shop,
});

function Shop() {
  return (
    <main className="avp-shop-page">
      <section className="avp-shop-hero">
        <div className="avp-shop-hero-glow" />
        <div className="avp-shop-hero-copy">
          <div className="eyebrow">THE ART VISIONARY PIXEL STORE</div>
          <h1>Bring a little<br/><em>wonder home.</em></h1>
          <p>Digital art for the spaces you inhabit and the worlds you imagine. Discover original visual collections, cinematic wallpapers and downloadable editions.</p>
          <div className="avp-shop-actions">
            {PAYHIP_STORE_URL && <Button variant="editorial" asChild><a href={PAYHIP_STORE_URL} target="_blank" rel="noopener noreferrer">Explore the AVP store <ArrowUpRight/></a></Button>}
            <Link to="/collections" className="editorial-link">Explore the art <ArrowUpRight size={15}/></Link>
          </div>
          <div className="avp-shop-trust"><span><ShieldCheck/> Secure checkout via Payhip</span><span><Download/> Instant digital downloads</span></div>
        </div>
        <div className="avp-shop-hero-art" aria-hidden="true"><div className="avp-shop-art-frame"><img src={heroImage} alt="" /><div className="avp-shop-art-caption">AVP / DIGITAL WORLDS · 2026</div></div></div>
      </section>
      {storefrontProducts.length > 0 ? (
        <section className="avp-shop-products" aria-labelledby="shop-catalogue-title">
          <div className="section-top"><div><div className="eyebrow">Curated digital editions</div><h2 id="shop-catalogue-title">The collection.</h2></div><span className="art-meta">{String(storefrontProducts.length).padStart(2,"0")} AVAILABLE EDITIONS</span></div>
          <StorefrontGrid products={storefrontProducts}/>
          <p className="shop-note">Checkout, payment and your download are handled securely by Payhip. Each product link opens its verified listing.</p>
        </section>
      ) : (
        <section className="avp-shop-featured">
          <div className="avp-shop-section-heading"><div><div className="eyebrow">Explore the AVP universe</div><h2>Find your <em>world.</em></h2><p>Browse the collections and choose the artwork that speaks to you.</p></div><Sparkles/></div>
          <CollectionGrid/>
        </section>
      )}
      <section className="avp-shop-bottom">
        <div><div className="eyebrow">A piece of another world</div><h2>Art that stays<br/><em>with you.</em></h2><p>Discover distinctive digital art made to bring atmosphere, imagination and character to your screens and spaces.</p></div>
        <div className="avp-shop-bottom-action">{PAYHIP_STORE_URL && <Button variant="editorial" asChild><a href={PAYHIP_STORE_URL} target="_blank" rel="noopener noreferrer">Visit the official store <ArrowUpRight/></a></Button>}<Link to="/contact" className="editorial-link">Questions? Contact AVP</Link></div>
      </section>
    </main>
  );
}
