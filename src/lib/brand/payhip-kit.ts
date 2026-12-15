/**
 * AVP Payhip storefront kit: copy, structure and asset specs. Studio-only.
 * Nothing here talks to Payhip; the owner applies it in Payhip's Store Builder.
 */

export const STORE_URL = "https://payhip.com/Artvisionarystore";
export const WEBSITE_URL = "https://marsh221.github.io/avp-website/";
export const STUDIO_EMAIL = "art.visionaryy@gmail.com";

export const palette = {
  black: "#050708",
  charcoal: "#0d1112",
  charcoalRaised: "#151b1c",
  deepTeal: "#0b2e2f",
  teal: "#3cc9b9",
  tealSoft: "#7fe0d4",
  gold: "#d9b879",
  goldLight: "#f3e5c5",
  goldDark: "#a8844a",
  text: "#f3efe6",
  muted: "#9fb2ae",
} as const;

export const storeName = "Art Visionary Pixel";
export const storeTagline = "Digital Art & Creative Worlds";

/** Short profile description (store header / bio field). 157 characters. */
export const shortDescription =
  "Independent digital art studio creating cinematic fantasy, mythology and surreal worlds. Original wallpapers, premium collections and printable art.";

export const aboutTitle = "About Art Visionary Pixel";

/** Long About section, replacing Payhip's default "About Me" block. */
export const aboutText = [
  "Art Visionary Pixel is an independent digital art studio creating immersive visual worlds inspired by fantasy, mythology, surrealism and cinematic imagination.",
  "From mystical realms and legendary creatures to neon futures and dreamlike landscapes, every AVP piece is an original artwork, composed with care and finished at high resolution, designed to transform screens, inspire spaces and reward collectors.",
  "Explore original phone wallpapers, premium digital art packs, complete collection bundles and printable artwork. Every purchase is an instant digital download, and every collection is part of a growing AVP universe.",
  "Enter a world beyond the ordinary.",
].join("\n\n");

export const heroHeadline = "Enter a world beyond the ordinary.";
export const heroSubheadline =
  "Original digital art from Art Visionary Pixel: cinematic fantasy, mythology and surreal worlds, made for your screens and your walls.";

export type KitSection = {
  order: number;
  section: string;
  heading?: string;
  body?: string;
  button?: { label: string; target: string };
  image?: string;
  notes: string;
};

export const homepageSections: KitSection[] = [
  {
    order: 1,
    section: "Hero / banner image",
    heading: heroHeadline,
    body: heroSubheadline,
    button: {
      label: "Shop the collection",
      target: "Your Phone Wallpapers collection (or All products)",
    },
    image: "avp-store-banner.png (or avp-store-banner-art-only.png if Payhip overlays the text)",
    notes:
      "Full width. Use the art-only banner if your theme already prints the heading over the image.",
  },
  {
    order: 2,
    section: "Text / rich text",
    heading: "Original digital art for screens, spaces and collectors",
    body: "Every AVP collection is a world of its own: ancient kingdoms and fallen gods, celestial realms, neon cities, elemental landscapes and surreal dreamscapes. Each artwork is delivered as a high-resolution instant download.",
    notes: "Keep it short; one paragraph.",
  },
  {
    order: 3,
    section: "Featured products",
    heading: "Bundles & premium packs",
    body: "AVP 2.0 Complete Phone Wallpaper Bundle · Fantasy Realms Premium Digital Art Pack",
    button: { label: "View all bundles", target: "Digital Bundles collection" },
    notes: "Pick the two bundle products so the best value is seen first.",
  },
  {
    order: 4,
    section: "Collection",
    heading: "Phone Wallpapers",
    body: "Four original artworks per pack, 2304 × 4096 px, made for modern phone screens.",
    button: { label: "Shop wallpapers", target: "Phone Wallpapers collection" },
    notes: "Shows the six collection packs.",
  },
  {
    order: 5,
    section: "Collection list (or featured collections)",
    heading: "Explore the worlds",
    body: "Phone Wallpapers · Desktop Wallpapers · Fantasy Art Packs · Premium Collections · Digital Bundles · Printable Posters",
    notes: "Lets customers browse by category.",
  },
  {
    order: 6,
    section: "Image with text",
    heading: aboutTitle,
    body: aboutText,
    button: { label: "Visit the AVP website", target: WEBSITE_URL },
    image: "avp-about.png",
    notes: "Replaces the default About Me block and its photograph. No personal photo.",
  },
  {
    order: 7,
    section: "Footer",
    body: `Art Visionary Pixel · Original digital art\nWebsite: ${WEBSITE_URL}\nContact: ${STUDIO_EMAIL}\nAll artwork © Art Visionary Pixel. Personal-use license; contact the studio for commercial licensing.`,
    notes: "Add the website and email as footer links if your theme supports them.",
  },
];

/** Payhip collections ("categories") and the product ids that belong in each. */
export const shopCategories: { name: string; description: string; productIds: string[] }[] = [
  {
    name: "Phone Wallpapers",
    description:
      "Original AVP artwork in high resolution (2304 × 4096 px), sized for modern phones.",
    productIds: [
      "dark-fantasy-phone-wallpapers",
      "fantasy-mythology-phone-wallpapers",
      "divine-realms-phone-wallpapers",
      "cyberpunk-future-worlds-phone-wallpapers",
      "nature-elemental-worlds-phone-wallpapers",
      "surreal-experimental-phone-wallpapers",
    ],
  },
  {
    name: "Desktop Wallpapers",
    description:
      "4K (3840 × 2160) desktop wallpapers: each complete AVP artwork framed on a cinematic backdrop.",
    productIds: [
      "dark-fantasy-desktop-wallpaper-pack",
      "fantasy-and-mythology-desktop-wallpaper-pack",
      "angels-gods-and-divine-realms-desktop-wallpaper-pack",
      "cyberpunk-and-future-worlds-desktop-wallpaper-pack",
      "nature-and-elemental-worlds-desktop-wallpaper-pack",
      "surreal-and-experimental-desktop-wallpaper-pack",
    ],
  },
  {
    name: "Fantasy Art Packs",
    description:
      "Dark fantasy, mythology and celestial worlds: themed packs for fantasy art lovers.",
    productIds: [
      "fantasy-realms-art-pack",
      "dark-fantasy-phone-wallpapers",
      "fantasy-mythology-phone-wallpapers",
      "divine-realms-phone-wallpapers",
    ],
  },
  {
    name: "Premium Collections",
    description: "Larger curated sets spanning multiple AVP collections.",
    productIds: ["fantasy-realms-art-pack", "avp-2-complete-phone-wallpaper-bundle"],
  },
  {
    name: "Digital Bundles",
    description: "The best value: complete collections in one download.",
    productIds: ["avp-2-complete-phone-wallpaper-bundle", "fantasy-realms-art-pack"],
  },
  {
    name: "Printable Posters",
    description: "Artwork prepared for printing and framing at home, with a print size guide.",
    productIds: ["divine-realms-printable-posters"],
  },
];

export type AssetSpec = {
  id: string;
  file: string;
  label: string;
  width: number;
  height: number;
  use: string;
};

export const brandAssets: AssetSpec[] = [
  {
    id: "profile",
    file: "avp-profile.png",
    label: "Profile image",
    width: 1200,
    height: 1200,
    use: "Store logo / profile picture. Designed to stay legible when Payhip crops it to a small circle.",
  },
  {
    id: "banner",
    file: "avp-store-banner.png",
    label: "Store banner (with text)",
    width: 2560,
    height: 1080,
    use: "Homepage hero / header image. Text sits in the left safe area; artwork carries the right side.",
  },
  {
    id: "banner-art",
    file: "avp-store-banner-art-only.png",
    label: "Store banner (art only)",
    width: 2560,
    height: 1080,
    use: "Use instead if your theme overlays its own heading, or for the mobile crop.",
  },
  {
    id: "about",
    file: "avp-about.png",
    label: "About AVP image",
    width: 1600,
    height: 1200,
    use: "Image for the About section (replaces the default photo).",
  },
];

/** Product cover images are generated per product (square, 1600 × 1600). */
export const PRODUCT_COVER_SIZE = 1600;
export const productCoverFile = (productId: string) => `product-${productId}.png`;

export const ASSET_DIR = "brand-assets/payhip";

/** Every file name the studio may save into ASSET_DIR. */
export function allowedAssetFiles(productIds: string[]) {
  return new Set([...brandAssets.map((a) => a.file), ...productIds.map(productCoverFile)]);
}

export const storeBuilderSteps: { title: string; steps: string[] }[] = [
  {
    title: "1. Profile image and store details",
    steps: [
      "In Payhip, open Settings → Account (or your store profile settings).",
      `Upload brand-assets/payhip/avp-profile.png as the profile/logo image.`,
      `Set the store name to "${storeName}" and paste the short description into the bio/description field.`,
    ],
  },
  {
    title: "2. Create the five collections",
    steps: [
      "Open Products → Collections and create: Phone Wallpapers, Desktop Wallpapers, Fantasy Art Packs, Premium Collections, Digital Bundles, Printable Posters.",
      "Paste each collection description from the kit. Add products to each collection once they are listed (a product can be in several collections).",
    ],
  },
  {
    title: "3. List the products",
    steps: [
      "For each product: Add Product → Digital product. Use Studio → Products → Copy all for title, description, price and tags.",
      "Upload product-<id>.png from brand-assets/payhip/ as the cover, and the preview images listed in the studio.",
      "Upload the download file from studio-files/packages/<id>.zip.",
      "After it is live, paste the product link into Studio → Products → Mark as listed, then Set status to Published.",
    ],
  },
  {
    title: "4. Store Builder: theme and homepage",
    steps: [
      "Open Store Builder. In the theme/design settings choose a dark colour scheme: background #0d1112, text #f3efe6, buttons/accent #3cc9b9, button text #050708.",
      "If font choices are offered, pick a serif for headings (closest to Cormorant Garamond) and a clean sans-serif for body text.",
      "Products section → Collection → Aspect ratio: choose Square so the 1600 × 1600 covers display uniformly.",
      "Build the homepage with the sections in the order listed in the kit. Remove the default About Me section and its photo.",
      "Footer: add the website link and studio email.",
    ],
  },
  {
    title: "5. Check before announcing",
    steps: [
      "Open the store on a phone and on a desktop browser. Check the banner crop, profile circle, and that every product shows its cover and price.",
      "Make a test purchase of a low-priced product with a 100% coupon to confirm the download works.",
    ],
  },
];
