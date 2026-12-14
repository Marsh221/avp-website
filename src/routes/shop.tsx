import { createFileRoute, Link } from "@tanstack/react-router";
import { PageIntro } from "@/components/art-gallery";
import { ShopButton } from "@/components/site-shell";
import { StorefrontGrid } from "@/components/storefront";
import { PAYHIP_STORE_URL, pageHead } from "@/lib/art-content";
import { storefrontProducts } from "@/lib/storefront-content";

export const Route = createFileRoute("/shop")({
  head: () =>
    pageHead(
      "Shop",
      "AVP digital editions, wallpapers and posters are sold through the official Art Visionary Pixel store on Payhip.",
    ),
  component: Shop,
});

function Shop() {
  return (
    <main className="inner-page">
      <PageIntro eyebrow="The official store" title="Our store lives on Payhip.">
        Digital editions, wallpaper packs and printable posters are sold exclusively through the
        AVP store on Payhip. Purchases, payments and downloads all happen there.
      </PageIntro>
      <div className="flex flex-col items-start gap-4">
        {PAYHIP_STORE_URL ? (
          <>
            <ShopButton />
            <p className="text-sm text-muted-foreground">Opens the Payhip store in a new tab.</p>
          </>
        ) : null}
        <Link to="/collections" className="editorial-link mt-4">
          Browse the collections
        </Link>
      </div>
      {storefrontProducts.length > 0 && (
        <section className="shop-catalogue" aria-labelledby="shop-catalogue-title">
          <div className="section-top">
            <div>
              <div className="eyebrow">Available now</div>
              <h2 id="shop-catalogue-title">Digital editions</h2>
            </div>
            <span className="art-meta">
              {String(storefrontProducts.length).padStart(2, "0")} PRODUCTS ON PAYHIP
            </span>
          </div>
          <StorefrontGrid products={storefrontProducts} />
          <p className="shop-note">
            Checkout, payment and your download are handled securely by Payhip. Each button opens
            that product’s page on Payhip in a new tab.
          </p>
        </section>
      )}
    </main>
  );
}
