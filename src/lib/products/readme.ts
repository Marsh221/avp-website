import { printSize } from "./image-size";
import { productTypeLabel, type Product } from "./schema";

/** Plain-text README included in every product ZIP: file list, usage, print guide and license. */
export function packageReadme(
  product: Product,
  files: { name: string; width?: number; height?: number }[],
) {
  const lines = files.map((f) =>
    f.width && f.height ? `  • ${f.name} — ${f.width} × ${f.height} px` : `  • ${f.name}`,
  );
  const images = files.filter((f) => f.width && f.height) as {
    name: string;
    width: number;
    height: number;
  }[];
  const portrait = images.length > 0 && images.every((f) => f.height > f.width);
  const landscape = images.length > 0 && images.every((f) => f.width > f.height);
  const largest = images.reduce<{ width: number; height: number } | undefined>(
    (best, f) => (!best || f.width * f.height > best.width * best.height ? f : best),
    undefined,
  );

  const usage: string[] = [];
  if (product.type === "phone-wallpaper" || (portrait && product.type !== "printable-poster")) {
    usage.push(
      "Phone wallpaper: transfer an image to your phone, open it in Photos/Gallery and",
      'choose "Use as Wallpaper" (iPhone) or "Set as wallpaper" (Android).',
    );
  }
  if (product.type === "desktop-wallpaper" || landscape) {
    usage.push(
      'Desktop wallpaper: right-click an image and choose your system\'s "Set as desktop background".',
    );
  }
  if (product.type === "printable-poster" && largest) {
    const p300 = printSize(largest.width, largest.height, 300);
    const p200 = printSize(largest.width, largest.height, 200);
    usage.push(
      "Printing: for best results use a photo-quality printer or a professional print service.",
      `  Up to ${p300.inches} (${p300.cm}) at 300 DPI (gallery quality)`,
      `  Up to ${p200.inches} (${p200.cm}) at 200 DPI (good poster quality)`,
      '  Choose "fit" rather than "fill" if your paper has a different shape, to avoid cropping.',
    );
  }

  return [
    "ART VISIONARY PIXEL",
    product.title,
    `${productTypeLabel(product.type)}`,
    "",
    "Thank you for supporting independent digital art.",
    "",
    "INCLUDED FILES",
    ...lines,
    "",
    ...(usage.length ? ["HOW TO USE", ...usage, ""] : []),
    "LICENSE",
    "Personal use only. You may use these files on your own devices and print them for",
    "your own home. Please do not resell, share, redistribute or use them commercially",
    "(including print-on-demand or AI training). For commercial licensing, contact the studio.",
    "",
    "Art Visionary Pixel · art.visionaryy@gmail.com",
    "",
  ].join("\r\n");
}
