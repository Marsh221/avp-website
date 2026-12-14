import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice, type StorefrontProduct } from "@/lib/storefront-content";

/** Public product grid. Every purchase link goes to the product's real Payhip page. */
export function StorefrontGrid({ products }: { products: StorefrontProduct[] }) {
  return (
    <ul className="shop-grid" aria-label="Products available on Payhip">
      {products.map((p) => (
        <li key={p.id}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}

export function ProductCard({ product: p }: { product: StorefrontProduct }) {
  const price = formatPrice(p.price);
  const details = [
    p.artworkCount ? `${p.artworkCount} artwork${p.artworkCount === 1 ? "" : "s"}` : "",
    p.fileCount ? `${p.fileCount} file${p.fileCount === 1 ? "" : "s"}` : "",
    "Instant download",
  ].filter(Boolean);
  return (
    <article className="shop-card" aria-labelledby={`product-${p.id}`}>
      <div className="shop-card-media">
        {p.coverUrl && <img src={p.coverUrl} alt="" loading="lazy" width="576" height="1024" />}
        {p.previewUrls.length > 1 && (
          <div className="shop-card-thumbs" aria-hidden="true">
            {p.previewUrls.slice(0, 3).map((u) => (
              <img key={u} src={u} alt="" loading="lazy" width="576" height="1024" />
            ))}
          </div>
        )}
      </div>
      <div className="shop-card-body">
        <span className="art-meta">{p.typeLabel}</span>
        <h3 id={`product-${p.id}`}>{p.title}</h3>
        <p className="body-copy">{p.summary}</p>
        <p className="art-meta">{details.join(" · ")}</p>
        <div className="shop-card-buy">
          <span className="shop-card-price">{price ?? "Price on Payhip"}</span>
          <Button variant="editorial" asChild>
            <a href={p.payhipUrl} target="_blank" rel="noopener noreferrer">
              Buy on Payhip <ArrowUpRight />
              <span className="sr-only"> (opens {p.title} on Payhip in a new tab)</span>
            </a>
          </Button>
        </div>
      </div>
    </article>
  );
}
