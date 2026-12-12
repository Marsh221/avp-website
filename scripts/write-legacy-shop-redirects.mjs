import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const legacySlugs = [
  "dark-fantasy",
  "mythical-worlds",
  "cosmic-art",
  "digital-wallpapers",
  "cinematic-creations",
  "surreal-art",
];

const redirectPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <meta http-equiv="refresh" content="0;url=../">
    <title>Shop — Art Visionary Pixel</title>
  </head>
  <body>
    <p>This product page has moved. <a href="../">Continue to the AVP shop</a>.</p>
  </body>
</html>
`;

const publicDirectory = process.argv[2] ?? ".output/public";
await Promise.all(
  legacySlugs.map(async (slug) => {
    const directory = join(publicDirectory, "shop", slug);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "index.html"), redirectPage);
  }),
);
