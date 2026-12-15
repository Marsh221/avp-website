import storefrontData from "@/content/storefront.json";
import { assetUrl } from "@/lib/content/repository";
import { storefrontSchema } from "@/lib/storefront-schema";

/**
 * Payhip store currency, as an ISO code such as "USD". Leave empty until it is
 * confirmed: without it the site says "Price on Payhip" instead of showing a
 * number customers could misread.
 */
export const STORE_CURRENCY: string = "";

export type StorefrontProduct = ReturnType<typeof toPublic>[number];

function toPublic(raw: unknown) {
  return storefrontSchema.parse(raw).map((p) => ({
    ...p,
    coverUrl: p.coverImage ? assetUrl(p.coverImage) : undefined,
    previewUrls: p.previewImages.map(assetUrl),
  }));
}

/** Products that are live on Payhip, safe to show publicly (validated at load). */
export const storefrontProducts = toPublic(storefrontData);

export function formatPrice(price: number | undefined, currency = STORE_CURRENCY) {
  if (price === undefined || !/^[A-Z]{3}$/.test(currency)) return undefined;
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(price);
}

/** The best live product for a collection page (its wallpaper pack, if listed). */
export function productForCollection(slug: string, products = storefrontProducts) {
  return (
    products.find((p) => p.collectionIds.length === 1 && p.collectionIds[0] === slug) ??
    products.find((p) => p.collectionIds.includes(slug))
  );
}
