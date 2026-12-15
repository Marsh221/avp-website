import type { ContentData } from "@/lib/content/schema";
import { storefrontSchema, type StorefrontEntry } from "@/lib/storefront-schema";
import { productTypeLabel, type Product } from "./schema";

/** First sentence(s) of a description, trimmed to a card-sized summary. */
export function summarize(text: string, max = 220) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const sentence = cut.lastIndexOf(". ");
  return sentence > 80 ? cut.slice(0, sentence + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
}

/**
 * Builds the public storefront from products. Only products that are
 * published AND recorded as listed on Payhip with a product URL are included,
 * so the website never advertises something customers cannot buy.
 */
export function toStorefront(products: Product[], content: ContentData): StorefrontEntry[] {
  const order = [
    "phone-wallpaper",
    "desktop-wallpaper",
    "premium-art-pack",
    "wallpaper-bundle",
    "digital-art-collection",
    "printable-poster",
  ];
  const published = new Set(
    content.collections.filter((c) => c.status === "published").map((c) => c.id),
  );
  return storefrontSchema.parse(
    products
      .filter((p) => p.status === "published" && p.payhip.listedAt && p.payhip.url)
      .sort(
        (a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.title.localeCompare(b.title),
      )
      .map((p) => ({
        id: p.id,
        title: p.title,
        typeLabel: productTypeLabel(p.type),
        category: p.category,
        summary: summarize(p.description),
        ...(p.price !== undefined ? { price: p.price } : {}),
        payhipUrl: p.payhip.url!,
        ...(p.coverImage ? { coverImage: p.coverImage } : {}),
        previewImages: p.previewImages.slice(0, 4),
        artworkCount: p.artworkIds.length,
        fileCount: p.files.length,
        collectionIds: p.collectionIds.filter((c) => published.has(c)),
      })),
  );
}
