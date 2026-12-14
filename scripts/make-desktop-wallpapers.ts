/**
 * Builds 4K desktop wallpapers from the vertical AVP originals (local studio tool):
 *   bun scripts/make-desktop-wallpapers.ts
 *
 * Composition (3840 × 2160): the complete artwork, uncropped, centred at 90%
 * height with a soft shadow, over a blurred and darkened backdrop made from the
 * same artwork. Originals are only read, never modified.
 *
 * Outputs
 *   studio-files/products/<desktop product id>/<name>_Desktop_4K.jpg  (download, private)
 *   public/images/products/desktop/<collection>-0N.webp                          (1280 × 720 preview)
 */
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { writeFileAtomic } from "../src/lib/fs-atomic.server";

export const W = 3840;
export const H = 2160;

const root = process.cwd();
const originals = path.join(root, "studio-files/originals/collections");
const previewDir = path.join(root, "public/images/products/desktop");

export async function composeDesktop(original: Buffer) {
  const backdrop = await sharp(original)
    .resize(W, H, { fit: "cover", position: "attention" })
    .blur(48)
    .modulate({ brightness: 0.42, saturation: 1.1 })
    .toBuffer();
  const artH = Math.round(H * 0.9);
  const art = await sharp(original).resize({ height: artH }).toBuffer();
  const { width: artW = 0 } = await sharp(art).metadata();
  const left = Math.round((W - artW) / 2);
  const top = Math.round((H - artH) / 2);
  const shadow = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="38"/></filter>
      <radialGradient id="v" cx="50%" cy="50%" r="75%"><stop offset="0.55" stop-color="#050708" stop-opacity="0"/><stop offset="1" stop-color="#050708" stop-opacity="0.7"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#v)"/>
      <rect x="${left + 10}" y="${top + 34}" width="${artW - 20}" height="${artH - 10}" fill="#000" fill-opacity="0.75" filter="url(#s)"/>
    </svg>`,
  );
  const edge = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${artW}" height="${artH}"><rect x="1" y="1" width="${artW - 2}" height="${artH - 2}" fill="none" stroke="#f3e5c5" stroke-opacity="0.22" stroke-width="2"/></svg>`,
  );
  return sharp(backdrop)
    .composite([
      { input: shadow, left: 0, top: 0 },
      { input: art, left, top },
      { input: edge, left, top },
    ])
    .toBuffer();
}

if (import.meta.main) {
  await mkdir(previewDir, { recursive: true });
  const products = JSON.parse(
    await readFile(path.join(root, "src/content/products.json"), "utf8"),
  ) as { id: string; type: string; collectionIds: string[] }[];
  const made: string[] = [];
  for (const collection of (await readdir(originals)).sort()) {
    const files = (await readdir(path.join(originals, collection)))
      .filter((n) => n.endsWith(".webp"))
      .sort();
    // Write into the matching desktop product’s private folder (its id), if it exists.
    const product = products.find(
      (p) => p.type === "desktop-wallpaper" && p.collectionIds[0] === collection,
    );
    const outDir = path.join(
      root,
      "studio-files/products",
      product?.id ?? `${collection}-desktop-wallpapers`,
    );
    await mkdir(outDir, { recursive: true });
    for (const [i, name] of files.entries()) {
      const original = await sharp(path.join(originals, collection, name)).toBuffer();
      const composed = await composeDesktop(original);
      const jpg = await sharp(composed)
        .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
        .toBuffer();
      const outName = `${name.replace(/_2x\.webp$/i, "")}_Desktop_4K.jpg`;
      await writeFileAtomic(path.join(outDir, outName), jpg);
      const preview = await sharp(composed).resize(1280, 720).webp({ quality: 78 }).toBuffer();
      await writeFileAtomic(path.join(previewDir, `${collection}-0${i + 1}.webp`), preview);
      made.push(`${collection}/${outName}  ${(jpg.length / 1048576).toFixed(1)} MB`);
    }
  }
  console.log(made.join("\n"));
  console.log(
    `\n${made.length} desktop wallpapers (${W}×${H}) + previews in public/images/products/desktop/`,
  );
}
