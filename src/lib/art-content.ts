const image = (filename: string) => `${import.meta.env.BASE_URL}images/${filename}`;
const collectionImage = (slug: string, filename: string) =>
  `${import.meta.env.BASE_URL}images/collections/${slug}/${filename}`;

export const heroImage = image("Crimson Moon Over the Mountain Temple.png");
export const sacredImage = image("sacred-language-of-hands.webp");
export const catalogueFilename = "avp-collection-catalogue.zip";
export const catalogueUrl = `${import.meta.env.BASE_URL}downloads/${catalogueFilename}`;

export const collections = [
  {
    slug: "dark-fantasy",
    name: "Dark Fantasy",
    image: collectionImage("dark-fantasy", "AVP2_Dark_Fantasy_01_2x.webp"),
    title: "Beyond the Last Gate",
    description: "Ancient kingdoms, fallen rulers and shadowed realms shaped by myth and mystery.",
    category: "Fantasy art collections",
    artworks: [
      { title: "Beyond the Last Gate", image: collectionImage("dark-fantasy", "AVP2_Dark_Fantasy_01_2x.webp") },
      { title: "Throne of Ashes", image: collectionImage("dark-fantasy", "AVP2_Dark_Fantasy_02_2x.webp") },
      { title: "The Fallen Kingdom", image: collectionImage("dark-fantasy", "AVP2_Dark_Fantasy_03_2x.webp") },
      { title: "Wings of the Abyss", image: collectionImage("dark-fantasy", "AVP2_Dark_Fantasy_04_2x.webp") },
    ],
  },
  {
    slug: "fantasy-mythology",
    name: "Fantasy & Mythology",
    image: collectionImage("fantasy-mythology", "AVP2_Fantasy_Mythology_01_2x.webp"),
    title: "Celestial Goddess of Dawn",
    description: "Gods, legendary creatures and timeless myths brought into vivid new worlds.",
    category: "Mythical art collections",
    artworks: [
      { title: "Celestial Goddess of Dawn", image: collectionImage("fantasy-mythology", "AVP2_Fantasy_Mythology_01_2x.webp") },
      { title: "Emerald Dragon Guardian", image: collectionImage("fantasy-mythology", "AVP2_Fantasy_Mythology_02_2x.webp") },
      { title: "Siren of the Deep Sea", image: collectionImage("fantasy-mythology", "AVP2_Fantasy_Mythology_03_2x.webp") },
      { title: "Phoenix of Eternal Flame", image: collectionImage("fantasy-mythology", "AVP2_Fantasy_Mythology_04_2x.webp") },
    ],
  },
  {
    slug: "divine-realms",
    name: "Angels, Gods & Divine Realms",
    image: collectionImage("divine-realms", "AVP2_Angels_Gods_Divine_Realms_01_2x.webp"),
    title: "Golden Ascending Angel",
    description: "Radiant celestial beings, sacred architecture and golden visions of the divine.",
    category: "Celestial art collections",
    artworks: [
      { title: "Golden Ascending Angel", image: collectionImage("divine-realms", "AVP2_Angels_Gods_Divine_Realms_01_2x.webp") },
      { title: "The Last Archangel", image: collectionImage("divine-realms", "AVP2_Angels_Gods_Divine_Realms_02_2x.webp") },
      { title: "The Awakening of the Divine", image: collectionImage("divine-realms", "AVP2_Angels_Gods_Divine_Realms_03_2x.webp") },
      { title: "Guardians of the Sacred Gate", image: collectionImage("divine-realms", "AVP2_Angels_Gods_Divine_Realms_04_2x.webp") },
    ],
  },
  {
    slug: "cyberpunk-future-worlds",
    name: "Cyberpunk & Future Worlds",
    image: collectionImage("cyberpunk-future-worlds", "AVP2_Cyberpunk_Future_Worlds_01_2x.webp"),
    title: "Neon Metropolis",
    description: "Neon cities, evolving technology and imagined futures at the edge of humanity.",
    category: "Futuristic digital art",
    artworks: [
      { title: "Neon Metropolis", image: collectionImage("cyberpunk-future-worlds", "AVP2_Cyberpunk_Future_Worlds_01_2x.webp") },
      { title: "The Last Human", image: collectionImage("cyberpunk-future-worlds", "AVP2_Cyberpunk_Future_Worlds_02_2x.webp") },
      { title: "Earth After Tomorrow", image: collectionImage("cyberpunk-future-worlds", "AVP2_Cyberpunk_Future_Worlds_03_2x.webp") },
      { title: "Beyond Human Reach", image: collectionImage("cyberpunk-future-worlds", "AVP2_Cyberpunk_Future_Worlds_04_2x.webp") },
    ],
  },
  {
    slug: "nature-elemental-worlds",
    name: "Nature & Elemental Worlds",
    image: collectionImage("nature-elemental-worlds", "AVP2_Nature_Elemental_Worlds_01_2x.webp"),
    title: "The Spirit of the Ancient Forest",
    description: "Elemental landscapes where forest, ice, fire and ocean become living worlds.",
    category: "Elemental art collections",
    artworks: [
      { title: "The Spirit of the Ancient Forest", image: collectionImage("nature-elemental-worlds", "AVP2_Nature_Elemental_Worlds_01_2x.webp") },
      { title: "Kingdom of the Frozen Earth", image: collectionImage("nature-elemental-worlds", "AVP2_Nature_Elemental_Worlds_02_2x.webp") },
      { title: "The Heart of the Burning World", image: collectionImage("nature-elemental-worlds", "AVP2_Nature_Elemental_Worlds_03_2x.webp") },
      { title: "Where the Ocean Meets the Sky", image: collectionImage("nature-elemental-worlds", "AVP2_Nature_Elemental_Worlds_04_2x.webp") },
    ],
  },
  {
    slug: "surreal-experimental",
    name: "Surreal & Experimental",
    image: collectionImage("surreal-experimental", "AVP2_Surreal_Experimental_01_2x.webp"),
    title: "The World Between Dreams",
    description: "Dream logic, altered perspectives and experimental visions beyond the ordinary.",
    category: "Surreal digital art",
    artworks: [
      { title: "The World Between Dreams", image: collectionImage("surreal-experimental", "AVP2_Surreal_Experimental_01_2x.webp") },
      { title: "Fragments of Consciousness", image: collectionImage("surreal-experimental", "AVP2_Surreal_Experimental_02_2x.webp") },
      { title: "The Architecture of Infinity", image: collectionImage("surreal-experimental", "AVP2_Surreal_Experimental_03_2x.webp") },
      { title: "The Eye Beyond Reality", image: collectionImage("surreal-experimental", "AVP2_Surreal_Experimental_04_2x.webp") },
    ],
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
