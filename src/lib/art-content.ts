import { loadContent, toPublicCollections } from "@/lib/content/repository";

const image = (filename: string) => `${import.meta.env.BASE_URL}images/${filename}`;

export const heroImage = image("Crimson Moon Over the Mountain Temple.png");
export const sacredImage = image("sacred-language-of-hands.webp");
export const catalogueFilename = "avp-collection-catalogue.zip";
export const catalogueUrl = `${import.meta.env.BASE_URL}downloads/${catalogueFilename}`;

/** Public collection view model, built from validated records in src/content. */
export const collections = toPublicCollections(loadContent());

export const services = [
  "AI-assisted visual creation",
  "Graphic design & advertising creatives",
  "Social media content creation",
  "Digital illustrations",
  "Brand visuals",
  "Creative campaign design",
];
export const checkoutAvailable = false;
/** Payhip storefront URL — the only store. Paste the full https:// address here; empty keeps the shop CTA on the shop page. */
export const PAYHIP_STORE_URL: string = "https://payhip.com/Artvisionarystore";
export const studioEmail = "art.visionaryy@gmail.com";
export function pageHead(title: string, description: string, image?: string) {
  return {
    meta: [
      { title: `${title} — Art Visionary Pixel` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — Art Visionary Pixel` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(image?.startsWith("https://")
        ? [
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ]
        : []),
    ],
  };
}
