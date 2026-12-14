/**
 * Renders every Payhip kit graphic to brand-assets/payhip/ (local studio tool):
 *   FONTCONFIG_FILE=<conf with AVP fonts> bun scripts/render-payhip-kit.ts
 * Uses the full-resolution originals when present (studio-files/originals),
 * otherwise the public previews. Source images are only read.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { ASSET_DIR, brandAssets, palette, productCoverFile } from "../src/lib/brand/payhip-kit";
import { productTypeLabel } from "../src/lib/products/schema";

const root = process.cwd();
const out = path.join(root, ASSET_DIR);
const DISPLAY = "Cormorant Garamond";
const SANS = "Plus Jakarta Sans";
const MONO = "Space Mono";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function source(image: string) {
  const original = path.join(root, "studio-files/originals", image.replace(/^images\//, ""));
  return existsSync(original) ? original : path.join(root, "public", image);
}

const MARK = (x: number, y: number, size: number) => {
  const s = size / 64;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M32 8 54 52H44L32 28 20 52H10L32 8Z" fill="url(#gold)"/>
    <path d="M23 43h18" stroke="${palette.goldLight}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="32" cy="17" r="2" fill="${palette.goldLight}"/></g>`;
};
const DEFS = (cx = 50, cy = 45) => `<defs>
  <radialGradient id="glow" cx="${cx}%" cy="${cy}%" r="75%">
    <stop offset="0" stop-color="#134848" stop-opacity="0.55"/>
    <stop offset="0.55" stop-color="#0b2e2f" stop-opacity="0.25"/>
    <stop offset="1" stop-color="#050708" stop-opacity="0"/></radialGradient>
  <linearGradient id="gold" x1="10" y1="8" x2="54" y2="52" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${palette.goldLight}"/><stop offset="0.45" stop-color="${palette.gold}"/>
    <stop offset="1" stop-color="${palette.goldDark}"/></linearGradient></defs>`;

const svg = (w: number, h: number, body: string, defs = DEFS()) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${defs}${body}</svg>`,
  );

function backdrop(w: number, h: number, cx = 50, cy = 45) {
  return sharp(
    svg(
      w,
      h,
      `<rect width="${w}" height="${h}" fill="${palette.black}"/><rect width="${w}" height="${h}" fill="url(#glow)"/>`,
      DEFS(cx, cy),
    ),
  );
}

type Card = { image: string; x: number; y: number; w: number; h: number };

/** Rounded artwork card with drop shadow and a fine metallic edge. */
async function cardLayers(
  cards: Card[],
  canvasW: number,
  canvasH: number,
): Promise<OverlayOptions[]> {
  const shadows = cards
    .map(
      ({ x, y, w, h }) =>
        `<rect x="${x + w * 0.02}" y="${y + w * 0.06}" width="${w * 0.96}" height="${h}" rx="${w * 0.02}" fill="#000" fill-opacity="0.7" filter="url(#sh)"/>`,
    )
    .join("");
  const layers: OverlayOptions[] = [
    {
      input: svg(
        canvasW,
        canvasH,
        shadows,
        `<defs><filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${Math.max(8, (cards[0]?.w ?? 100) * 0.06)}"/></filter></defs>`,
      ),
      left: 0,
      top: 0,
    },
  ];
  for (const { image, x, y, w, h } of cards) {
    const W = Math.round(w);
    const H = Math.round(h);
    const r = Math.max(4, Math.round(W * 0.018));
    const mask = svg(W, H, `<rect width="${W}" height="${H}" rx="${r}" fill="#fff"/>`, "");
    const art = await sharp(await readFile(source(image)))
      .resize(W, H, { fit: "cover", position: "centre" })
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toBuffer();
    const edge = svg(
      W,
      H,
      `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="${r}" fill="none" stroke="${palette.goldLight}" stroke-opacity="0.28" stroke-width="${Math.max(1.5, W * 0.004)}"/>`,
      "",
    );
    // Clip cards that extend past the canvas edges.
    const left = Math.round(x);
    const top = Math.round(y);
    const cropTop = Math.max(0, -top);
    const cropH = Math.min(H - cropTop, canvasH - Math.max(top, 0));
    const merged = await sharp(art)
      .composite([{ input: edge }])
      .extract({ left: 0, top: cropTop, width: W, height: cropH })
      .toBuffer();
    layers.push({ input: merged, left, top: Math.max(top, 0) });
  }
  return layers;
}

async function save(file: string, img: sharp.Sharp) {
  const target = path.join(out, file);
  await img.png({ compressionLevel: 9 }).toFile(target);
  const m = await sharp(target).metadata();
  console.log(`${file}  ${m.width}×${m.height}`);
}

// ---- Profile ------------------------------------------------------------------
async function profile(size = 1200) {
  const c = size / 2;
  const body = `<rect width="${size}" height="${size}" fill="${palette.black}"/><rect width="${size}" height="${size}" fill="url(#glow)"/>
    <circle cx="${c}" cy="${c}" r="${size * 0.44}" fill="none" stroke="${palette.teal}" stroke-opacity="0.55" stroke-width="${size * 0.006}"/>
    <circle cx="${c}" cy="${c}" r="${size * 0.415}" fill="none" stroke="${palette.gold}" stroke-opacity="0.45" stroke-width="${size * 0.0025}"/>
    ${MARK(c - size * 0.25, size * 0.17, size * 0.5)}
    <text x="${c + size * 0.02}" y="${size * 0.79}" text-anchor="middle" fill="${palette.teal}" font-family="${MONO}" font-size="${size * 0.085}" letter-spacing="${size * 0.04}">AVP</text>`;
  await save("avp-profile.png", sharp(svg(size, size, body, DEFS(50, 42))));
}

// ---- Banner ---------------------------------------------------------------------
const BANNER_ART = [
  "images/collections/fantasy-mythology/AVP2_Fantasy_Mythology_04_2x.webp",
  "images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp",
  "images/collections/divine-realms/AVP2_Angels_Gods_Divine_Realms_01_2x.webp",
  "images/collections/cyberpunk-future-worlds/AVP2_Cyberpunk_Future_Worlds_01_2x.webp",
  "images/collections/surreal-experimental/AVP2_Surreal_Experimental_01_2x.webp",
];

async function banner(withText: boolean, w = 2560, h = 1080) {
  // Large panels so the artwork is the main attraction.
  const art = withText ? [BANNER_ART[0]!, BANNER_ART[2]!, BANNER_ART[3]!] : BANNER_ART.slice(0, 4);
  const ch = h * 0.86;
  const cw = ch * (9 / 16);
  const gap = w * 0.008;
  const total = art.length * cw + (art.length - 1) * gap;
  const left = withText ? w * 0.985 - total : (w - total) / 2;
  const cards = art.map((image, i) => ({
    image,
    x: left + i * (cw + gap),
    y: (h - ch) / 2 + (i % 2 === 0 ? -1 : 1) * h * 0.035,
    w: cw,
    h: ch,
  }));
  const s0 = withText ? 0.3 : 0.03;
  const s1 = withText ? 0.4 : 0.1;
  const grade = `<defs><linearGradient id="fx" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#050708" stop-opacity="1"/><stop offset="${s0}" stop-color="#050708" stop-opacity="0.96"/>
      <stop offset="${s1}" stop-color="#050708" stop-opacity="0.15"/><stop offset="0.94" stop-color="#050708" stop-opacity="0"/>
      <stop offset="1" stop-color="#050708" stop-opacity="0.55"/></linearGradient>
    <linearGradient id="fy" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#050708" stop-opacity="0.55"/><stop offset="0.2" stop-color="#050708" stop-opacity="0"/>
      <stop offset="0.8" stop-color="#050708" stop-opacity="0"/><stop offset="1" stop-color="#050708" stop-opacity="0.65"/></linearGradient>
    <linearGradient id="gold" x1="10" y1="8" x2="54" y2="52" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${palette.goldLight}"/><stop offset="0.45" stop-color="${palette.gold}"/><stop offset="1" stop-color="${palette.goldDark}"/></linearGradient></defs>`;
  const u = h / 1080;
  const x = w * 0.06;
  const text = withText
    ? `${MARK(x, h * 0.2, 84 * u)}
      <text x="${x + 110 * u}" y="${h * 0.2 + 52 * u}" fill="${palette.teal}" font-family="${MONO}" font-size="${28 * u}" letter-spacing="${9 * u}">ART VISIONARY PIXEL</text>
      <text x="${x}" y="${h * 0.48}" fill="${palette.text}" font-family="${DISPLAY}" font-weight="500" font-size="${92 * u}">Enter a world</text>
      <text x="${x}" y="${h * 0.48 + 100 * u}" fill="${palette.text}" font-family="${DISPLAY}" font-style="italic" font-weight="500" font-size="${92 * u}">beyond the ordinary.</text>
      <rect x="${x}" y="${h * 0.48 + 146 * u}" width="${120 * u}" height="${2 * u}" fill="${palette.gold}"/>
      <text x="${x}" y="${h * 0.48 + 222 * u}" fill="${palette.muted}" font-family="${SANS}" font-weight="500" font-size="${30 * u}">Original digital art · Wallpapers · Collections · Prints</text>`
    : "";
  const overlay = svg(
    w,
    h,
    `<rect width="${w}" height="${h}" fill="url(#fx)"/><rect width="${w}" height="${h}" fill="url(#fy)"/>${text}`,
    grade,
  );
  const img = backdrop(w, h, 68, 50).composite([
    ...(await cardLayers(cards, w, h)),
    { input: overlay },
  ]);
  await save(
    withText ? "avp-store-banner.png" : "avp-store-banner-art-only.png",
    sharp(await img.png().toBuffer()),
  );
}

// ---- About ------------------------------------------------------------------------
async function about(w = 1600, h = 1200) {
  const ch = h * 0.78;
  const cw = ch * (9 / 16);
  const centers = [w * 0.27, w * 0.5, w * 0.73];
  const art = [BANNER_ART[0]!, BANNER_ART[2]!, BANNER_ART[4]!];
  const cards = [0, 2, 1].map((i) => {
    const sc = i === 1 ? 1 : 0.86;
    return {
      image: art[i]!,
      x: centers[i]! - (cw * sc) / 2,
      y: (h - ch * sc) / 2 + (i === 1 ? 0 : h * 0.07),
      w: cw * sc,
      h: ch * sc,
    };
  });
  const layers: OverlayOptions[] = [];
  for (const c of cards) layers.push(...(await cardLayers([c], w, h)));
  const m = h * 0.11;
  layers.push({ input: svg(w, h, MARK(w - m - h * 0.04, h - m - h * 0.04, m)) });
  await save(
    "avp-about.png",
    sharp(await backdrop(w, h, 50, 42).composite(layers).png().toBuffer()),
  );
}

// ---- Product covers -------------------------------------------------------------------
type P = {
  id: string;
  title: string;
  type: string;
  artworkIds: string[];
  collectionIds: string[];
  previewImages: string[];
};
type A = { id: string; image: string; collectionId: string };

async function cover(p: P, artworks: A[], size = 1600) {
  const u = size / 1600;
  const top = 110 * u;
  const areaH = 980 * u;
  let cards: Card[];
  if (p.type === "desktop-wallpaper") {
    // 16:9 previews of the actual 4K wallpapers in a 2×2 grid.
    const gap = 24 * u;
    const cw = (1400 * u - gap) / 2;
    const chh = cw * (9 / 16);
    const total = 2 * chh + gap;
    cards = p.previewImages.slice(0, 4).map((image, i) => ({
      image,
      x: (size - (2 * cw + gap)) / 2 + (i % 2) * (cw + gap),
      y: top + (areaH - total) / 2 + Math.floor(i / 2) * (chh + gap),
      w: cw,
      h: chh,
    }));
  } else {
    const arts = p.artworkIds.map((id) => artworks.find((a) => a.id === id)!).filter(Boolean);
    let images = arts.map((a) => a.image);
    if (arts.length > 4) {
      const firsts = p.collectionIds
        .map((c) => arts.find((a) => a.collectionId === c))
        .filter((a): a is A => !!a);
      images = [...firsts, ...arts.filter((a) => !firsts.includes(a))]
        .slice(0, 8)
        .map((a) => a.image);
    }
    if (images.length <= 4) {
      const n = Math.max(images.length, 1);
      const gap = 26 * u;
      const ch = Math.min(areaH, ((1400 * u - gap * (n - 1)) / n) * (16 / 9));
      const cw = ch * (9 / 16);
      const total = n * cw + (n - 1) * gap;
      cards = images.map((image, i) => ({
        image,
        x: (size - total) / 2 + i * (cw + gap),
        y: top + (areaH - ch) / 2 + (n > 1 ? (i % 2 === 0 ? -1 : 1) * 18 * u : 0),
        w: cw,
        h: ch,
      }));
    } else {
      const cols = 4;
      const rows = Math.ceil(images.length / cols);
      const gap = 20 * u;
      const ch = (areaH - gap * (rows - 1)) / rows;
      const cw = ch * (9 / 16);
      const total = cols * cw + (cols - 1) * gap;
      cards = images.map((image, i) => ({
        image,
        x: (size - total) / 2 + (i % cols) * (cw + gap),
        y: top + Math.floor(i / cols) * (ch + gap),
        w: cw,
        h: ch,
      }));
    }
  }
  const [main, sub] = p.title.split(" — ");
  const mainSize = Math.min(96, Math.floor(1380 / Math.max(1, main!.length * 0.5))) * u;
  const n = p.artworkIds.length;
  const meta =
    p.type === "printable-poster"
      ? `${n} printable artworks · print guide included`
      : p.type === "phone-wallpaper"
        ? `${n} high-resolution phone wallpapers · 2304 × 4096`
        : p.type === "desktop-wallpaper"
          ? `${n} desktop wallpapers · 4K 3840 × 2160`
          : `${n} original artworks · instant download`;
  const band = `<defs><linearGradient id="band" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#050708" stop-opacity="0"/><stop offset="0.25" stop-color="#050708" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#050708" stop-opacity="1"/></linearGradient>
    <linearGradient id="gold" x1="10" y1="8" x2="54" y2="52" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${palette.goldLight}"/><stop offset="0.45" stop-color="${palette.gold}"/><stop offset="1" stop-color="${palette.goldDark}"/></linearGradient></defs>`;
  const text = `<rect x="0" y="${1060 * u}" width="${size}" height="${size - 1060 * u}" fill="url(#band)"/>
    <text x="${size / 2 + 4 * u}" y="${1215 * u}" text-anchor="middle" fill="${palette.teal}" font-family="${MONO}" font-size="${30 * u}" letter-spacing="${8 * u}">${esc(productTypeLabel(p.type).toUpperCase())}</text>
    <text x="${size / 2}" y="${1320 * u}" text-anchor="middle" fill="${palette.text}" font-family="${DISPLAY}" font-weight="500" font-size="${mainSize}">${esc(main!)}</text>
    ${sub ? `<text x="${size / 2}" y="${1395 * u}" text-anchor="middle" fill="${palette.goldLight}" font-family="${DISPLAY}" font-style="italic" font-weight="500" font-size="${60 * u}">${esc(sub)}</text>` : ""}
    <text x="${size / 2}" y="${1470 * u}" text-anchor="middle" fill="${palette.muted}" font-family="${SANS}" font-weight="500" font-size="${28 * u}">${esc(meta)}</text>
    ${MARK(size / 2 - 28 * u, 1500 * u, 56 * u)}`;
  const img = backdrop(size, size, 50, 36).composite([
    ...(await cardLayers(cards, size, size)),
    { input: svg(size, size, text, band) },
  ]);
  await save(productCoverFile(p.id), sharp(await img.png().toBuffer()));
}

await mkdir(out, { recursive: true });
await profile();
await banner(true);
await banner(false);
await about();
const products = JSON.parse(
  await readFile(path.join(root, "src/content/products.json"), "utf8"),
) as P[];
const artworks = JSON.parse(
  await readFile(path.join(root, "src/content/artworks.json"), "utf8"),
) as A[];
for (const p of products) await cover(p, artworks);
console.log(`\n${brandAssets.length + products.length} images written to ${ASSET_DIR}/`);
