import { z } from "zod";

/**
 * Content records for AVP collections and artworks.
 *
 * Shaped as flat, table-like rows (stable `id`, foreign key `collectionId`,
 * `sortOrder`, `status`) so they map one-to-one onto future Supabase tables.
 * Image paths are stored relative to the site base (e.g. "images/...") and are
 * resolved to URLs only in the repository layer.
 */
const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and single hyphens");

const imagePath = z
  .string()
  .regex(/^images\/[^\s?#]+\.(?:webp|png|jpe?g|avif)$/i, "Image must be a path under images/")
  .refine((p) => !p.includes(".."), "Image path must not contain ..");

export const contentStatus = z.enum(["draft", "published", "archived"]);

export const collectionSchema = z.strictObject({
  id: slug,
  slug,
  name: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(500),
  category: z.string().trim().min(1).max(120),
  coverImage: imagePath,
  status: contentStatus,
  sortOrder: z.number().int().nonnegative(),
});

export const artworkSchema = z.strictObject({
  id: slug,
  slug,
  collectionId: slug,
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(2000).optional(),
  image: imagePath,
  /** Price in the Payhip store currency, up to two decimal places. */
  price: z
    .number()
    .nonnegative()
    .max(100000)
    .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most two decimal places")
    .optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  status: contentStatus,
  sortOrder: z.number().int().nonnegative(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  /** Optional Payhip product page for this artwork. */
  payhipUrl: z
    .url({
      protocol: /^https$/,
      hostname: /(^|\.)payhip\.com$/,
      error: "Use an https://payhip.com link",
    })
    .optional(),
});

/** Validates a whole dataset, including cross-record integrity. */
export const contentSchema = z
  .object({
    collections: z.array(collectionSchema),
    artworks: z.array(artworkSchema),
  })
  .superRefine(({ collections, artworks }, ctx) => {
    const unique = (rows: { id: string; slug: string }[], path: "collections" | "artworks") => {
      for (const key of ["id", "slug"] as const) {
        const seen = new Set<string>();
        rows.forEach((row, i) => {
          if (seen.has(row[key])) {
            ctx.addIssue({
              code: "custom",
              path: [path, i, key],
              message: `Duplicate ${key} "${row[key]}"`,
            });
          }
          seen.add(row[key]);
        });
      }
    };
    unique(collections, "collections");
    unique(artworks, "artworks");
    const ids = new Set(collections.map((c) => c.id));
    artworks.forEach((a, i) => {
      if (!ids.has(a.collectionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["artworks", i, "collectionId"],
          message: `Unknown collection "${a.collectionId}"`,
        });
      }
    });
  });

export type CollectionRecord = z.infer<typeof collectionSchema>;
export type ArtworkRecord = z.infer<typeof artworkSchema>;
export type ContentData = z.infer<typeof contentSchema>;
