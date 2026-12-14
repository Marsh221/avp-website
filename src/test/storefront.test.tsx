import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import productsData from "@/content/products.json";
import storefrontData from "@/content/storefront.json";
import { loadContent } from "@/lib/content/repository";
import { imageSize, printSize } from "@/lib/products/image-size";
import { markListed, saveProduct } from "@/lib/products/mutations";
import { packageReadme } from "@/lib/products/readme";
import { productsSchema } from "@/lib/products/schema";
import { createProductStore } from "@/lib/products/store.server";
import { summarize, toStorefront } from "@/lib/products/storefront";
import { storefrontSchema } from "@/lib/storefront-schema";
import { routeTree } from "@/routeTree.gen";

const base = vi.hoisted(() => {
  vi.stubEnv("BASE_URL", "/avp-website/");
  return "/avp-website/";
});
// Lets each test choose which products are "live" on the public site.
const live = vi.hoisted(() => ({ entries: [] as unknown[], currency: "" }));
vi.mock("@/lib/storefront-content", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/storefront-content")>();
  const { assetUrl } = await import("@/lib/content/repository");
  const { storefrontSchema: schema } = await import("@/lib/storefront-schema");
  const list = () =>
    schema.parse(live.entries).map((p) => ({
      ...p,
      coverUrl: p.coverImage ? assetUrl(p.coverImage) : undefined,
      previewUrls: p.previewImages.map(assetUrl),
    }));
  return {
    ...real,
    get storefrontProducts() {
      return list();
    },
    formatPrice: (price: number | undefined) => real.formatPrice(price, live.currency),
    productForCollection: (slug: string) => real.productForCollection(slug, list()),
  };
});
vi.setConfig({ testTimeout: 30_000 });

const content = loadContent();
const NOW = "2026-12-14T10:00:00.000Z";
const seed = () => productsSchema.parse(structuredClone(productsData));

/** Owner records a real listing, then publishes: the only path onto the public site. */
function listAndPublish(id: string, url: string) {
  let products = markListed(seed(), content, { id, url }, NOW).products;
  const { payhip: _p, updatedAt: _u, ...fields } = products.find((p) => p.id === id)!;
  products = saveProduct(products, content, { ...fields, status: "published" }, NOW).products;
  return products;
}

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    basepath: base,
    history: createMemoryHistory({ initialEntries: [`${base}${path}`] }),
    context: { queryClient: new QueryClient() },
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}

beforeEach(() => {
  live.entries = [];
  live.currency = "";
});

describe("storefront feed", () => {
  it("is empty today: nothing is advertised before it is live on Payhip", () => {
    expect(storefrontSchema.parse(storefrontData)).toEqual([]);
    expect(toStorefront(seed(), content)).toEqual([]);
  });

  it("includes only published products with a recorded Payhip listing", () => {
    const listedOnly = markListed(
      seed(),
      content,
      { id: "fantasy-realms-art-pack", url: "https://payhip.com/b/Fr12A" },
      NOW,
    ).products;
    expect(toStorefront(listedOnly, content)).toEqual([]); // listed but not yet published

    const entries = toStorefront(
      listAndPublish("fantasy-realms-art-pack", "https://payhip.com/b/Fr12A"),
      content,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      id: "fantasy-realms-art-pack",
      payhipUrl: "https://payhip.com/b/Fr12A",
      price: 12,
      artworkCount: 12,
      fileCount: 12,
      typeLabel: "Premium digital art pack",
    });
  });

  it("never exposes private file paths, keys or internal fields", () => {
    const products = listAndPublish("fantasy-realms-art-pack", "https://payhip.com/b/Fr12A");
    const json = JSON.stringify(toStorefront(products, content));
    expect(json).not.toMatch(
      /"files"|products\/|studio-files|productKey|listedAt|updatedAt|"tags"/,
    );
    expect(Object.keys(toStorefront(products, content)[0]!).sort()).toEqual([
      "artworkCount",
      "category",
      "collectionIds",
      "coverImage",
      "fileCount",
      "id",
      "payhipUrl",
      "previewImages",
      "price",
      "summary",
      "title",
      "typeLabel",
    ]);
  });

  it("summarises long descriptions at a sentence boundary", () => {
    const text = "First sentence is here and is quite long indeed for testing. ".repeat(8);
    const s = summarize(text, 220);
    expect(s.length).toBeLessThanOrEqual(220);
    expect(s.endsWith(".")).toBe(true);
  });
});

describe("customer shopping journey", () => {
  it("leaves the shop page exactly as before while nothing is listed", async () => {
    const page = await renderAt("shop");
    try {
      await screen.findByRole("heading", { level: 1, name: "Our store lives on Payhip." });
      expect(screen.queryByRole("list", { name: "Products available on Payhip" })).toBeNull();
      expect(screen.getAllByRole("link", { name: /Shop/ })[0]).toHaveAttribute(
        "href",
        "https://payhip.com/Artvisionarystore",
      );
    } finally {
      page.unmount();
    }
  });

  it("shows live products with a safe Buy on Payhip link to the product page", async () => {
    live.entries = toStorefront(
      listAndPublish("dark-fantasy-phone-wallpapers", "https://payhip.com/b/DfW4x"),
      content,
    );
    const page = await renderAt("shop");
    try {
      const grid = await screen.findByRole("list", { name: "Products available on Payhip" });
      const card = within(grid).getByRole("article", {
        name: "Dark Fantasy — Phone Wallpaper Pack",
      });
      expect(card).toHaveTextContent("Phone wallpapers");
      expect(card).toHaveTextContent("4 artworks · 4 files · Instant download");
      expect(card).toHaveTextContent("Price on Payhip"); // no currency confirmed yet
      const buy = within(card).getByRole("link", { name: /Buy on Payhip/ });
      expect(buy).toHaveAttribute("href", "https://payhip.com/b/DfW4x");
      expect(buy).toHaveAttribute("target", "_blank");
      expect(buy).toHaveAttribute("rel", "noopener noreferrer");
      const cover = card.querySelector("img");
      expect(cover?.getAttribute("src")).toBe(
        `${base}images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp`,
      );
      expect(screen.getByText(/handled securely by Payhip/)).toBeInTheDocument();
    } finally {
      page.unmount();
    }
  });

  it("shows a formatted price once the store currency is confirmed", async () => {
    live.entries = toStorefront(
      listAndPublish("avp-2-complete-phone-wallpaper-bundle", "https://payhip.com/b/All24"),
      content,
    );
    live.currency = "USD";
    const page = await renderAt("shop");
    try {
      const card = await screen.findByRole("article", {
        name: "AVP 2.0 Complete Phone Wallpaper Bundle",
      });
      expect(card).toHaveTextContent("$19.00");
    } finally {
      page.unmount();
    }
  });

  it("links a collection page straight to its live wallpaper pack", async () => {
    live.entries = toStorefront(
      listAndPublish("dark-fantasy-phone-wallpapers", "https://payhip.com/b/DfW4x"),
      content,
    );
    const page = await renderAt("collections/dark-fantasy");
    try {
      const buy = await screen.findByRole("link", { name: /Buy the phone wallpapers/ });
      expect(buy).toHaveAttribute("href", "https://payhip.com/b/DfW4x");
    } finally {
      page.unmount();
    }
    const other = await renderAt("collections/divine-realms");
    try {
      await screen.findByRole("link", { name: /Visit the shop/ });
      expect(screen.queryByRole("link", { name: /Buy the/ })).toBeNull();
    } finally {
      other.unmount();
    }
  });
});

describe("studio → storefront file pipeline", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "avp-storefront-"));
    mkdirSync(join(root, "src/content"), { recursive: true });
    writeFileSync(join(root, "src/content/products.json"), JSON.stringify(seed(), null, 2) + "\n");
    cpSync("public/images/collections", join(root, "public/images/collections"), {
      recursive: true,
    });
    // Stand-in originals for the fixture (real originals are git-ignored and local-only).
    cpSync("public/images/collections", join(root, "studio-files/originals/collections"), {
      recursive: true,
    });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("regenerates storefront.json when a product is listed and published", async () => {
    const store = createProductStore(root);
    let { revision } = await store.read();
    ({ revision } = await store.update(revision, content, (p) =>
      markListed(
        p,
        content,
        { id: "dark-fantasy-phone-wallpapers", url: "https://payhip.com/b/DfW4x" },
        NOW,
      ),
    ));
    const afterListing = JSON.parse(
      readFileSync(join(root, "src/content/storefront.json"), "utf8"),
    );
    expect(afterListing).toEqual([]);
    await store.update(revision, content, (p) => {
      const {
        payhip: _p,
        updatedAt: _u,
        ...fields
      } = p.find((x) => x.id === "dark-fantasy-phone-wallpapers")!;
      return saveProduct(p, content, { ...fields, status: "published" }, NOW);
    });
    const live = storefrontSchema.parse(
      JSON.parse(readFileSync(join(root, "src/content/storefront.json"), "utf8")),
    );
    expect(live.map((e) => [e.id, e.payhipUrl])).toEqual([
      ["dark-fantasy-phone-wallpapers", "https://payhip.com/b/DfW4x"],
    ]);
  });

  it("adds a README with license and print guide to poster packages, keeping images byte-identical", async () => {
    const store = createProductStore(root);
    const poster = seed().find((p) => p.id === "divine-realms-printable-posters")!;
    const built = await store.buildPackage(poster);
    expect(built.count).toBe(4);
    const zip = readFileSync(join(root, built.path));
    const names: string[] = [];
    let offset = 0;
    let readme = "";
    while (zip.readUInt32LE(offset) === 0x04034b50) {
      const size = zip.readUInt32LE(offset + 18);
      const nameLen = zip.readUInt16LE(offset + 26);
      const name = zip.toString("utf8", offset + 30, offset + 30 + nameLen);
      const data = zip.subarray(offset + 30 + nameLen, offset + 30 + nameLen + size);
      names.push(name);
      if (name === "README.txt") readme = data.toString("utf8");
      else
        expect(
          Buffer.compare(
            data,
            readFileSync(join(root, "studio-files", poster.files[names.length - 1]!)),
          ),
        ).toBe(0);
      offset += 30 + nameLen + size;
    }
    expect(names.at(-1)).toBe("README.txt");
    // README reports the real pixel size of whatever files are packaged (stand-ins here).
    const dims = imageSize(
      new Uint8Array(readFileSync(join(root, "studio-files", poster.files[0]!))),
    )!;
    const print = printSize(dims.width, dims.height, 300);
    expect(readme).toContain(`Up to ${print.inches} (${print.cm}) at 300 DPI`);
    expect(readme).toContain(
      `AVP2_Angels_Gods_Divine_Realms_01_2x.webp — ${dims.width} × ${dims.height} px`,
    );
    expect(readme).toContain("Personal use only");
  });
});

describe("image size reader", () => {
  it("reads real WebP and PNG dimensions without decoding", () => {
    const webp = new Uint8Array(
      readFileSync("public/images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp").subarray(
        0,
        64,
      ),
    );
    expect(imageSize(webp)).toEqual({ width: 864, height: 1536 }); // public preview
    const original = "studio-files/originals/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp";
    if (existsSync(original)) {
      expect(imageSize(new Uint8Array(readFileSync(original).subarray(0, 64)))).toEqual({
        width: 2304,
        height: 4096,
      });
    }
    const png = new Uint8Array(
      readFileSync("public/images/Crimson Moon Over the Mountain Temple.png").subarray(0, 64),
    );
    expect(imageSize(png)).toEqual({ width: 1672, height: 941 });
  });

  it("reads a JPEG frame header and rejects unknown data", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x08, 0x70, 0x0f,
      0x00, 0x03,
    ]);
    expect(imageSize(jpeg)).toEqual({ width: 3840, height: 2160 });
    expect(imageSize(new TextEncoder().encode("not an image at all, sorry"))).toBeUndefined();
  });

  it("computes print sizes", () => {
    expect(printSize(2304, 4096, 300)).toEqual({ inches: "7.7 × 13.7 in", cm: "19.5 × 34.7 cm" });
  });

  it("writes usage instructions for wallpapers", () => {
    const pack = seed().find((p) => p.id === "dark-fantasy-phone-wallpapers")!;
    const text = packageReadme(pack, [{ name: "a.webp", width: 2304, height: 4096 }]);
    expect(text).toContain("Use as Wallpaper");
    expect(text).not.toContain("DPI");
  });
});
