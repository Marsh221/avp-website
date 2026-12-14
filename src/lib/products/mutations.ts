import { z } from "zod";
import { ContentError, fieldErrorsOf, slugify } from "@/lib/content/mutations";
import type { ContentData } from "@/lib/content/schema";
import {
  payhipKeyFromUrl,
  payhipListingSchema,
  productIntegrityIssues,
  productObject,
  productSchema,
  productTypeLabel,
  type Product,
} from "./schema";

/** Pure product mutations: each returns a new validated product list. */

function validate(products: Product[], content: ContentData): Product[] {
  const parsed = z.array(productSchema).safeParse(products);
  if (!parsed.success) {
    throw new ContentError("Please fix the highlighted fields.", fieldErrorsOf(parsed.error));
  }
  const issues = productIntegrityIssues(parsed.data, content);
  if (issues.length) {
    const fieldErrors: Record<string, string> = {};
    for (const i of issues) fieldErrors[String(i.path.at(-1))] ??= i.message;
    throw new ContentError(issues[0]!.message, fieldErrors);
  }
  return parsed.data;
}

export const productInputSchema = productObject.omit({ updatedAt: true, payhip: true }).extend({
  id: z.string().optional(),
});
export type ProductInput = z.input<typeof productInputSchema>;

/** Creates (no id) or updates (existing id) a product. Payhip listing data is kept. */
export function saveProduct(
  products: Product[],
  content: ContentData,
  input: ProductInput,
  now = new Date().toISOString(),
) {
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ContentError("Please fix the highlighted fields.", fieldErrorsOf(parsed.error));
  }
  const { id, ...fields } = parsed.data;
  let record: Product;
  let next: Product[];
  if (id) {
    const existing = products.find((p) => p.id === id);
    if (!existing) throw new ContentError(`Product "${id}" no longer exists.`);
    record = { ...existing, ...fields, payhip: existing.payhip, updatedAt: now };
    if (fields.price === undefined) delete record.price;
    if (fields.coverImage === undefined) delete record.coverImage;
    next = products.map((p) => (p.id === id ? record : p));
  } else {
    const taken = new Set(products.map((p) => p.id));
    const root = slugify(fields.title) || "product";
    let newId = root;
    for (let n = 2; taken.has(newId); n++) newId = `${root}-${n}`;
    const privateFiles = fields.files.filter((f) => f.startsWith("products/"));
    if (privateFiles.length) {
      throw new ContentError("Save the product first, then add files from its private folder.", {
        files: `Private files go in products/${newId}/ after the product is created`,
      });
    }
    record = { id: newId, ...fields, payhip: {}, updatedAt: now };
    next = [...products, record];
  }
  return { products: validate(next, content), record };
}

export function deleteProduct(products: Product[], content: ContentData, id: string) {
  const existing = products.find((p) => p.id === id);
  if (!existing) throw new ContentError(`Product "${id}" no longer exists.`);
  if (existing.payhip.listedAt) {
    throw new ContentError(
      "This product is recorded as live on Payhip. Mark it as not listed first (and remove it in Payhip if needed).",
    );
  }
  return {
    products: validate(
      products.filter((p) => p.id !== id),
      content,
    ),
    record: existing,
  };
}

export const listingInputSchema = z.object({
  id: z.string(),
  url: payhipListingSchema.shape.url.unwrap(),
  productKey: payhipListingSchema.shape.productKey,
});

/** Records that the owner listed the product on Payhip at the given real URL. */
export function markListed(
  products: Product[],
  content: ContentData,
  input: z.input<typeof listingInputSchema>,
  now = new Date().toISOString(),
) {
  const parsed = listingInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ContentError("Please enter the product's Payhip link.", fieldErrorsOf(parsed.error));
  }
  const existing = products.find((p) => p.id === parsed.data.id);
  if (!existing) throw new ContentError(`Product "${parsed.data.id}" no longer exists.`);
  if (/^https:\/\/(?:www\.)?payhip\.com\/Artvisionarystore\/?$/i.test(parsed.data.url)) {
    throw new ContentError(
      "That is the storefront link. Use this product's own Payhip page link.",
      {
        url: "Use the product page link, e.g. https://payhip.com/b/AbC12",
      },
    );
  }
  const productKey = parsed.data.productKey || payhipKeyFromUrl(parsed.data.url);
  const record: Product = {
    ...existing,
    payhip: { url: parsed.data.url, ...(productKey ? { productKey } : {}), listedAt: now },
    updatedAt: now,
  };
  return {
    products: validate(
      products.map((p) => (p.id === record.id ? record : p)),
      content,
    ),
    record,
  };
}

/** Removes the listing record; a published product returns to "ready for review". */
export function markUnlisted(
  products: Product[],
  content: ContentData,
  id: string,
  now = new Date().toISOString(),
) {
  const existing = products.find((p) => p.id === id);
  if (!existing) throw new ContentError(`Product "${id}" no longer exists.`);
  const record: Product = {
    ...existing,
    status: existing.status === "published" ? "review" : existing.status,
    payhip: {},
    updatedAt: now,
  };
  return {
    products: validate(
      products.map((p) => (p.id === id ? record : p)),
      content,
    ),
    record,
  };
}

// ---- Listing preparation ---------------------------------------------------

export type ListingCheck = { label: string; ok: boolean; detail?: string };

/** Checks what Payhip needs before the owner creates the listing by hand. */
export function listingChecklist(
  product: Product,
  fileStatus: Record<string, { exists: boolean }> = {},
): ListingCheck[] {
  const missing = product.files.filter((f) => fileStatus[f] && !fileStatus[f].exists);
  return [
    { label: "Title", ok: product.title.trim().length > 0 },
    {
      label: "Description (at least 80 characters)",
      ok: product.description.trim().length >= 80,
      detail: `${product.description.trim().length} characters`,
    },
    {
      label: "Price set",
      ok: product.price !== undefined,
      ...(product.price === undefined ? { detail: "Pricing needs your approval" } : {}),
    },
    { label: "Cover image", ok: !!product.coverImage },
    { label: "Preview images", ok: product.previewImages.length > 0 },
    {
      label: "Downloadable files",
      ok: product.files.length > 0 && missing.length === 0,
      detail: missing.length
        ? `${missing.length} file(s) not found`
        : `${product.files.length} file(s)`,
    },
    { label: "Tags", ok: product.tags.length > 0 },
  ];
}

/** Plain-text blocks ready to paste into Payhip's Add Product form. */
export function listingText(product: Product, content: ContentData) {
  const artworks = product.artworkIds
    .map((id) => content.artworks.find((a) => a.id === id)?.title)
    .filter(Boolean);
  const price = product.price !== undefined ? product.price.toFixed(2) : "";
  const included = artworks.length
    ? `\n\nIncluded artworks:\n${artworks.map((t) => `• ${t}`).join("\n")}`
    : "";
  const files = product.files.length
    ? `\n\nDownload includes ${product.files.length} file(s).`
    : "";
  const description = `${product.description.trim()}${included}${files}\n\nA digital download from Art Visionary Pixel. No physical item will be shipped. For personal use; please contact the studio for commercial licensing.`;
  const all = [
    `Title: ${product.title}`,
    `Type: ${productTypeLabel(product.type)}`,
    `Price: ${price || "(not set)"}`,
    `Category: ${product.category || "(not set)"}`,
    `Tags: ${product.tags.join(", ")}`,
    "",
    description,
  ].join("\n");
  return { title: product.title, price, tags: product.tags.join(", "), description, all };
}
