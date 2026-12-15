import { z } from "zod";
import type { ContentData } from "@/lib/content/schema";

/**
 * Digital products sold through Payhip. Studio-only data: the public site never
 * imports this module or src/content/products.json.
 *
 * Downloadable files are referenced, never embedded, from exactly two roots:
 *  - "products/<product-id>/…"  → studio-files/products/<product-id>/… (private, git-ignored)
 *  - "originals/…"               → studio-files/originals/… (full-resolution artwork, private, read-only)
 *  - "images/…"                  → public/images/… (public previews, read-only)
 */

export const PAYHIP_STORE_URL = "https://payhip.com/Artvisionarystore";

export const productTypes = [
  { id: "phone-wallpaper", label: "Phone wallpapers" },
  { id: "desktop-wallpaper", label: "Desktop wallpapers" },
  { id: "printable-poster", label: "Printable posters" },
  { id: "digital-art-collection", label: "Digital art collection" },
  { id: "wallpaper-bundle", label: "Wallpaper bundle" },
  { id: "premium-art-pack", label: "Premium digital art pack" },
] as const;
export const productType = z.enum([
  "phone-wallpaper",
  "desktop-wallpaper",
  "printable-poster",
  "digital-art-collection",
  "wallpaper-bundle",
  "premium-art-pack",
]);
export type ProductTypeId = (typeof productTypes)[number]["id"];

export const productStatuses = [
  { id: "draft", label: "Draft" },
  { id: "review", label: "Ready to publish" },
  { id: "published", label: "Published on Payhip" },
] as const;
export const productStatus = z.enum(["draft", "review", "published"]);

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and single hyphens");

const imagePath = z
  .string()
  .regex(/^images\/[^\s?#:]+\.(?:webp|png|jpe?g|avif)$/i, "Must be an image under images/")
  .refine((p) => !p.split("/").includes(".."), "Path must not contain ..");

export const DOWNLOAD_EXTENSIONS = [
  "zip",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "tif",
  "tiff",
  "pdf",
] as const;
const downloadExt = new RegExp(`\\.(?:${DOWNLOAD_EXTENSIONS.join("|")})$`, "i");

/** A downloadable file reference. Validated again on the server against the real file system. */
export const filePath = z
  .string()
  .max(300)
  .refine((p) => /^(?:products\/[a-z0-9-]+\/|originals\/|images\/)[^\\:?#*"<>|]+$/.test(p), {
    message: "Files must be under products/<product-id>/, originals/ or images/",
  })
  .refine((p) => !p.split("/").some((s) => s === ".." || s === "." || s === ""), {
    message: "Path must not contain empty, . or .. segments",
  })
  .refine((p) => downloadExt.test(p), {
    message: `Allowed file types: ${DOWNLOAD_EXTENSIONS.join(", ")}`,
  });

const payhipUrl = z.url({
  protocol: /^https$/,
  hostname: /^(?:www\.)?payhip\.com$/,
  error: "Use an https://payhip.com/… link",
});

export const payhipListingSchema = z.strictObject({
  url: payhipUrl.optional(),
  /** Payhip product key, the last part of the product URL (e.g. payhip.com/b/AbC12). */
  productKey: z
    .string()
    .regex(/^[A-Za-z0-9]{3,32}$/, "Letters and numbers only")
    .optional(),
  /** ISO date the owner confirmed the product is live on Payhip. */
  listedAt: z.iso.datetime().optional(),
});

const money = z
  .number()
  .nonnegative()
  .max(10000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most two decimal places");

/** Field shape without cross-field rules (used to derive form input schemas). */
export const productObject = z.strictObject({
  id: slug,
  title: z.string().trim().min(1).max(120),
  type: productType,
  description: z.string().trim().max(5000),
  /** Price in the Payhip store currency. */
  price: money.optional(),
  category: z.string().trim().max(80),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  status: productStatus,
  artworkIds: z.array(slug).max(200),
  collectionIds: z.array(slug).max(50),
  coverImage: imagePath.optional(),
  previewImages: z.array(imagePath).max(20),
  files: z.array(filePath).max(100),
  payhip: payhipListingSchema,
  updatedAt: z.iso.datetime(),
});

export const productSchema = productObject.superRefine((p, ctx) => {
  if (p.payhip.listedAt && !p.payhip.url) {
    ctx.addIssue({
      code: "custom",
      path: ["payhip", "url"],
      message: "A listed product needs its Payhip URL",
    });
  }
  // Never claim a product is published unless the owner recorded a real listing.
  if (p.status === "published" && !p.payhip.listedAt) {
    ctx.addIssue({
      code: "custom",
      path: ["status"],
      message: "Mark the product as listed on Payhip (with its URL) before setting it to published",
    });
  }
  for (const [key, list] of [
    ["files", p.files],
    ["previewImages", p.previewImages],
    ["artworkIds", p.artworkIds],
    ["collectionIds", p.collectionIds],
  ] as const) {
    if (new Set(list).size !== list.length) {
      ctx.addIssue({ code: "custom", path: [key], message: "Remove duplicate entries" });
    }
  }
  for (const f of p.files) {
    if (f.startsWith("products/") && !f.startsWith(`products/${p.id}/`)) {
      ctx.addIssue({
        code: "custom",
        path: ["files"],
        message: `Private files must be inside products/${p.id}/`,
      });
    }
  }
});

export type Product = z.infer<typeof productSchema>;
export const productsSchema = z.array(productSchema);

/** Checks product references against the content library and unique ids. */
export function productIntegrityIssues(products: Product[], content: ContentData) {
  const issues: { path: (string | number)[]; message: string }[] = [];
  const artworkIds = new Set(content.artworks.map((a) => a.id));
  const collectionIds = new Set(content.collections.map((c) => c.id));
  const seen = new Set<string>();
  products.forEach((p, i) => {
    if (seen.has(p.id)) issues.push({ path: [i, "id"], message: `Duplicate product id "${p.id}"` });
    seen.add(p.id);
    for (const id of p.artworkIds) {
      if (!artworkIds.has(id))
        issues.push({ path: [i, "artworkIds"], message: `Unknown artwork "${id}"` });
    }
    for (const id of p.collectionIds) {
      if (!collectionIds.has(id))
        issues.push({ path: [i, "collectionIds"], message: `Unknown collection "${id}"` });
    }
  });
  return issues;
}

/** Extracts the product key from a Payhip product URL such as https://payhip.com/b/AbC12. */
export function payhipKeyFromUrl(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (!/^(?:www\.)?payhip\.com$/.test(u.hostname)) return undefined;
    const m = u.pathname.match(/^\/b\/([A-Za-z0-9]{3,32})\/?$/);
    return m?.[1];
  } catch {
    return undefined;
  }
}

export const productTypeLabel = (id: string) => productTypes.find((t) => t.id === id)?.label ?? id;
export const productStatusLabel = (id: string) =>
  productStatuses.find((s) => s.id === id)?.label ?? id;
