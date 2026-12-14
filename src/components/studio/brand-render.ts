import { palette } from "@/lib/brand/payhip-kit";

/**
 * Canvas renderers for the AVP Payhip kit. They run in the owner's browser
 * (dev-only studio), using the real artwork files and the site's web fonts,
 * and never modify the source images.
 */

type Ctx = CanvasRenderingContext2D;

export const FONTS = {
  display: '"Cormorant Garamond", Georgia, serif',
  sans: '"Plus Jakarta Sans", system-ui, sans-serif',
  mono: '"Space Mono", ui-monospace, monospace',
};

export async function loadFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all(
    [
      `500 100px ${FONTS.display}`,
      `italic 500 100px ${FONTS.display}`,
      `500 40px ${FONTS.sans}`,
      `400 30px ${FONTS.mono}`,
    ].map((f) => document.fonts.load(f).catch(() => undefined)),
  );
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(src: string) {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not load ${src}`));
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

function setSpacing(ctx: Ctx, px: number) {
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`;
}

/** Draws an image cropped to fill the box (like CSS object-fit: cover). */
function cover(
  ctx: Ctx,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.42,
) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = Math.min(Math.max((img.naturalHeight - sh) * focusY, 0), img.naturalHeight - sh);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Framed artwork card with shadow and a fine metallic edge. */
function artCard(
  ctx: Ctx,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.42,
) {
  const r = Math.max(4, w * 0.018);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = w * 0.12;
  ctx.shadowOffsetY = w * 0.05;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = palette.black;
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();
  cover(ctx, img, x, y, w, h, focusY);
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.strokeStyle = "rgba(243,229,197,0.28)";
  ctx.lineWidth = Math.max(1, w * 0.004);
  ctx.stroke();
  ctx.restore();
}

function goldGradient(ctx: Ctx, x: number, y: number, size: number) {
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, palette.goldLight);
  g.addColorStop(0.45, palette.gold);
  g.addColorStop(1, palette.goldDark);
  return g;
}

/**
 * The AVP mark from public/avp-mark.svg (64-unit grid): the "A" peak, crossbar
 * and spark, drawn in metallic gold. (x, y) is the top-left of the 64×64 box.
 */
export function drawMark(ctx: Ctx, x: number, y: number, size: number, { tile = false } = {}) {
  const s = size / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (tile) {
    roundRectPath(ctx, 0, 0, 64, 64, 14);
    ctx.fillStyle = "#07131b";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(32, 8);
  ctx.lineTo(54, 52);
  ctx.lineTo(44, 52);
  ctx.lineTo(32, 28);
  ctx.lineTo(20, 52);
  ctx.lineTo(10, 52);
  ctx.closePath();
  ctx.fillStyle = goldGradient(ctx, 10, 8, 44);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(23, 43);
  ctx.lineTo(41, 43);
  ctx.strokeStyle = palette.goldLight;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 17, 2, 0, Math.PI * 2);
  ctx.fillStyle = palette.goldLight;
  ctx.fill();
  ctx.restore();
}

function backdrop(ctx: Ctx, w: number, h: number, cx = 0.5, cy = 0.45) {
  ctx.fillStyle = palette.black;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, Math.max(w, h) * 0.75);
  g.addColorStop(0, "rgba(19,72,72,0.55)");
  g.addColorStop(0.55, "rgba(11,46,47,0.25)");
  g.addColorStop(1, "rgba(5,7,8,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function fitText(
  ctx: Ctx,
  text: string,
  font: (px: number) => string,
  start: number,
  maxWidth: number,
) {
  let px = start;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxWidth && px > 12) {
    px -= 2;
    ctx.font = font(px);
  }
  return px;
}

// ---- Assets ------------------------------------------------------------------

export function drawProfile(ctx: Ctx, size: number) {
  backdrop(ctx, size, size, 0.5, 0.42);
  const c = size / 2;
  // Fine rings sit inside the circular crop Payhip applies.
  ctx.beginPath();
  ctx.arc(c, c, size * 0.44, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(60,201,185,0.55)";
  ctx.lineWidth = size * 0.006;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, size * 0.415, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(217,184,121,0.45)";
  ctx.lineWidth = size * 0.0025;
  ctx.stroke();
  const mark = size * 0.5;
  drawMark(ctx, c - mark / 2, size * 0.17, mark);
  ctx.fillStyle = palette.teal;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `400 ${Math.round(size * 0.085)}px ${FONTS.mono}`;
  setSpacing(ctx, size * 0.04);
  ctx.fillText("AVP", c + size * 0.02, size * 0.79);
  setSpacing(ctx, 0);
}

export const BANNER_ART = [
  "images/collections/fantasy-mythology/AVP2_Fantasy_Mythology_04_2x.webp",
  "images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp",
  "images/collections/divine-realms/AVP2_Angels_Gods_Divine_Realms_01_2x.webp",
  "images/collections/cyberpunk-future-worlds/AVP2_Cyberpunk_Future_Worlds_01_2x.webp",
  "images/collections/surreal-experimental/AVP2_Surreal_Experimental_01_2x.webp",
];

export function drawBanner(
  ctx: Ctx,
  w: number,
  h: number,
  art: HTMLImageElement[],
  { withText = true } = {},
) {
  backdrop(ctx, w, h, 0.68, 0.5);
  // Artwork gallery: staggered portrait panels across the right two-thirds.
  const count = Math.min(art.length, 5);
  const gap = w * 0.008;
  const left = withText ? w * 0.4 : w * 0.06;
  const right = w * (withText ? 0.985 : 0.94);
  const cw = (right - left - gap * (count - 1)) / count;
  const ch = Math.min(cw * (16 / 9), h * 1.02);
  art.slice(0, count).forEach((img, i) => {
    const offset = (i % 2 === 0 ? -1 : 1) * h * 0.045;
    artCard(ctx, img, left + i * (cw + gap), (h - ch) / 2 + offset, cw, ch, 0.38);
  });
  // Cinematic grade: fade into charcoal at the edges.
  const fade = ctx.createLinearGradient(0, 0, w, 0);
  fade.addColorStop(0, "rgba(5,7,8,1)");
  fade.addColorStop(withText ? 0.36 : 0.03, "rgba(5,7,8,0.96)");
  fade.addColorStop(withText ? 0.5 : 0.12, "rgba(5,7,8,0.15)");
  fade.addColorStop(0.94, "rgba(5,7,8,0)");
  fade.addColorStop(1, "rgba(5,7,8,0.55)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  const vignette = ctx.createLinearGradient(0, 0, 0, h);
  vignette.addColorStop(0, "rgba(5,7,8,0.55)");
  vignette.addColorStop(0.2, "rgba(5,7,8,0)");
  vignette.addColorStop(0.8, "rgba(5,7,8,0)");
  vignette.addColorStop(1, "rgba(5,7,8,0.65)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  if (!withText) return;
  const x = w * 0.06;
  const unit = h / 1080;
  drawMark(ctx, x, h * 0.2, 84 * unit);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = palette.teal;
  ctx.font = `400 ${Math.round(28 * unit)}px ${FONTS.mono}`;
  setSpacing(ctx, 9 * unit);
  ctx.fillText("ART VISIONARY PIXEL", x + 110 * unit, h * 0.2 + 42 * unit);
  setSpacing(ctx, 0);
  ctx.fillStyle = palette.text;
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 ${Math.round(124 * unit)}px ${FONTS.display}`;
  ctx.fillText("Enter a world", x, h * 0.48);
  ctx.font = `italic 500 ${Math.round(124 * unit)}px ${FONTS.display}`;
  ctx.fillText("beyond the ordinary.", x, h * 0.48 + 128 * unit);
  ctx.fillStyle = palette.gold;
  ctx.fillRect(x, h * 0.48 + 182 * unit, 120 * unit, 2 * unit);
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.round(32 * unit)}px ${FONTS.sans}`;
  ctx.fillText(
    "Original digital art · Wallpapers · Collections · Prints",
    x,
    h * 0.48 + 250 * unit,
  );
}

export function drawAbout(ctx: Ctx, w: number, h: number, art: HTMLImageElement[]) {
  backdrop(ctx, w, h, 0.5, 0.42);
  const ch = h * 0.78;
  const cw = ch * (9 / 16);
  const centers = [w * 0.27, w * 0.5, w * 0.73];
  const lifts = [0.07, 0, 0.07];
  // Back cards first, centre card last so it sits on top.
  [0, 2, 1].forEach((i) => {
    const img = art[i];
    if (!img) return;
    const scale = i === 1 ? 1 : 0.86;
    const cwi = cw * scale;
    const chi = ch * scale;
    artCard(ctx, img, centers[i]! - cwi / 2, (h - chi) / 2 + h * lifts[i]!, cwi, chi);
  });
  drawMark(ctx, w - h * 0.11 - h * 0.04, h - h * 0.11 - h * 0.04, h * 0.11);
}

export type CoverInput = {
  title: string;
  typeLabel: string;
  meta: string;
  art: HTMLImageElement[];
};

export function drawProductCover(
  ctx: Ctx,
  size: number,
  { title, typeLabel, meta, art }: CoverInput,
) {
  backdrop(ctx, size, size, 0.5, 0.36);
  const u = size / 1600;
  const artTop = 110 * u;
  const artBottom = 1090 * u;
  const areaH = artBottom - artTop;
  if (art.length <= 4) {
    const n = Math.max(art.length, 1);
    const gap = 26 * u;
    const ch = Math.min(areaH, ((1400 * u - gap * (n - 1)) / n) * (16 / 9));
    const cw = ch * (9 / 16);
    const total = n * cw + (n - 1) * gap;
    art.forEach((img, i) => {
      const lift = n > 1 ? (i % 2 === 0 ? -1 : 1) * 18 * u : 0;
      artCard(
        ctx,
        img,
        (size - total) / 2 + i * (cw + gap),
        artTop + (areaH - ch) / 2 + lift,
        cw,
        ch,
      );
    });
  } else {
    const cols = 4;
    const rows = Math.ceil(Math.min(art.length, 8) / cols);
    const gap = 20 * u;
    const ch = (areaH - gap * (rows - 1)) / rows;
    const cw = ch * (9 / 16);
    const total = cols * cw + (cols - 1) * gap;
    art.slice(0, cols * rows).forEach((img, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      artCard(ctx, img, (size - total) / 2 + c * (cw + gap), artTop + r * (ch + gap), cw, ch);
    });
  }
  // Title band
  const band = ctx.createLinearGradient(0, 1060 * u, 0, size);
  band.addColorStop(0, "rgba(5,7,8,0)");
  band.addColorStop(0.25, "rgba(5,7,8,0.85)");
  band.addColorStop(1, "rgba(5,7,8,1)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 1060 * u, size, size - 1060 * u);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.teal;
  ctx.font = `400 ${Math.round(30 * u)}px ${FONTS.mono}`;
  setSpacing(ctx, 8 * u);
  ctx.fillText(typeLabel.toUpperCase(), size / 2 + 4 * u, 1215 * u);
  setSpacing(ctx, 0);
  ctx.fillStyle = palette.text;
  const [main, sub] = title.split(" — ");
  fitText(ctx, main!, (px) => `500 ${px}px ${FONTS.display}`, Math.round(96 * u), size * 0.86);
  ctx.fillText(main!, size / 2, 1320 * u);
  if (sub) {
    fitText(
      ctx,
      sub,
      (px) => `italic 500 ${px}px ${FONTS.display}`,
      Math.round(60 * u),
      size * 0.8,
    );
    ctx.fillStyle = palette.goldLight;
    ctx.fillText(sub, size / 2, 1395 * u);
  }
  ctx.fillStyle = palette.muted;
  ctx.font = `500 ${Math.round(28 * u)}px ${FONTS.sans}`;
  ctx.fillText(meta, size / 2, 1470 * u);
  drawMark(ctx, size / 2 - 28 * u, 1500 * u, 56 * u);
}
