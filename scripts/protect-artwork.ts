/**
 * Protects full-resolution artwork (local studio tool, run with `bun scripts/protect-artwork.ts`).
 *
 * 1. Copies each original from public/images/collections/ to the git-ignored
 *    studio-files/originals/collections/ (verified by SHA-256; never overwritten).
 * 2. Replaces the public file with an optimized preview at the SAME path, so
 *    every public URL keeps working while full-size files are no longer served.
 *
 * Safe to re-run: previews are always regenerated from the saved originals.
 */
import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { writeFileAtomic } from "../src/lib/fs-atomic.server";

export const PREVIEW_WIDTH = 864; // 1.5× the 576 px display width; 864 × 1536 for 9:16 art
export const PREVIEW_QUALITY = 80;

const root = process.cwd();
const publicDir = path.join(root, "public/images/collections");
const originalsDir = path.join(root, "studio-files/originals/collections");
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

async function exists(p: string) {
  return stat(p).then(
    () => true,
    () => false,
  );
}

const report: string[] = [];
let before = 0;
let after = 0;
for (const collection of (await readdir(publicDir)).sort()) {
  const dir = path.join(publicDir, collection);
  if (!(await stat(dir)).isDirectory()) continue;
  for (const name of (await readdir(dir)).filter((n) => /\.webp$/i.test(n)).sort()) {
    const publicFile = path.join(dir, name);
    const originalFile = path.join(originalsDir, collection, name);
    await mkdir(path.dirname(originalFile), { recursive: true });

    if (!(await exists(originalFile))) {
      const meta = await sharp(publicFile).metadata();
      if ((meta.width ?? 0) <= PREVIEW_WIDTH) {
        throw new Error(
          `${publicFile} is already preview-sized and has no saved original; refusing.`,
        );
      }
      await copyFile(publicFile, originalFile);
      const [a, b] = await Promise.all([readFile(publicFile), readFile(originalFile)]);
      if (sha(a) !== sha(b)) throw new Error(`Copy verification failed for ${name}`);
    }

    const original = await readFile(originalFile);
    const preview = await sharp(original)
      .resize({ width: PREVIEW_WIDTH, withoutEnlargement: true })
      .webp({ quality: PREVIEW_QUALITY, effort: 6 })
      .toBuffer();
    await writeFileAtomic(publicFile, preview);
    const m = await sharp(preview).metadata();
    before += original.length;
    after += preview.length;
    report.push(
      `${collection}/${name}: ${(original.length / 1024).toFixed(0)} KB → ${(preview.length / 1024).toFixed(0)} KB (${m.width}×${m.height})`,
    );
  }
}
console.log(report.join("\n"));
console.log(
  `\n${report.length} previews. Public artwork: ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB. Originals: studio-files/originals/collections/`,
);
