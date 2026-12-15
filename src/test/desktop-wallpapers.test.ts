import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { composeDesktop, H, W } from "../../scripts/make-desktop-wallpapers";

describe("desktop wallpaper composition", () => {
  it("produces a 3840 × 2160 image and leaves the source untouched", async () => {
    const path = "public/images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp";
    const before = readFileSync(path);
    const out = await composeDesktop(before);
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([W, H]);
    expect([W, H]).toEqual([3840, 2160]);
    expect(Buffer.compare(readFileSync(path), before)).toBe(0);
  }, 60_000);
});
