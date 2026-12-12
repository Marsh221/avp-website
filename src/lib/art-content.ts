const image = (filename: string) => `${import.meta.env.BASE_URL}images/${filename}`;

export const heroImage = image("Crimson Moon Over the Mountain Temple.png");
export const sacredImage = image("sacred-language-of-hands.webp");
export const catalogueFilename = "avp-collection-catalogue.zip";
export const catalogueUrl = `${import.meta.env.BASE_URL}downloads/${catalogueFilename}`;

export const collections = [
  {
    slug: "dark-fantasy",
    name: "Dark Fantasy",
    image: image("gold-gateway.webp"),
    title: "Beyond the Last Gate",
    description: "Ancient stone, celestial fire, and a passage into the unknown.",
    category: "Fantasy art collections",
  },
  {
    slug: "mythical-worlds",
    name: "Mythical Worlds",
    image: image("phoenix-closeup.webp"),
    title: "The Phoenix Awakens",
    description: "A mythical creature reborn in living gold and flame.",
    category: "Exclusive digital collections",
  },
  {
    slug: "cosmic-art",
    name: "Cosmic Art",
    image: image("crimson-eye.webp"),
    title: "The Crimson Observer",
    description: "A cosmic sphere suspended between fire, shadow, and infinity.",
    category: "High-resolution artwork",
  },
  {
    slug: "digital-wallpapers",
    name: "Digital Wallpapers",
    image: image("cosmic-orbit.webp"),
    title: "Enter the Future",
    description: "Surreal digital worlds and vivid visions for your everyday canvas.",
    category: "Digital wallpaper packs",
  },
  {
    slug: "cinematic-creations",
    name: "Cinematic Creations",
    image: image("red-wasteland.webp"),
    title: "The Silent Expanse",
    description: "A monumental red horizon shaped by distance, silence, and scale.",
    category: "Printable posters",
  },
  {
    slug: "surreal-art",
    name: "Surreal & Experimental Art",
    image: image("glitch-portrait.webp"),
    title: "A Mind in Fragments",
    description: "A human silhouette dissolving into color, signal, and possibility.",
    category: "Phone and desktop bundles",
  },
];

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
export const PAYHIP_STORE_URL: string = "";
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
