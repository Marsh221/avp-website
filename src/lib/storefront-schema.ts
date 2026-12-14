import { z } from "zod";

/**
 * Public, browser-safe storefront entries generated from studio products.
 * Contains only what a customer may see: no file paths, private notes or
 * unlisted products. Generated into src/content/storefront.json by the studio;
 * an entry exists only for a product the owner recorded as live on Payhip.
 */
const imagePath = z
  .string()
  .regex(/^images\/[^\s?#:]+\.(?:webp|png|jpe?g|avif)$/i)
  .refine((p) => !p.split("/").includes(".."));

export const storefrontEntrySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1).max(120),
  typeLabel: z.string().min(1).max(60),
  category: z.string().max(80),
  summary: z.string().max(400),
  price: z.number().nonnegative().optional(),
  payhipUrl: z.url({ protocol: /^https$/, hostname: /^(?:www\.)?payhip\.com$/ }),
  coverImage: imagePath.optional(),
  previewImages: z.array(imagePath).max(4),
  artworkCount: z.number().int().nonnegative(),
  fileCount: z.number().int().nonnegative(),
  collectionIds: z.array(z.string()),
});
export const storefrontSchema = z.array(storefrontEntrySchema);
export type StorefrontEntry = z.infer<typeof storefrontEntrySchema>;
