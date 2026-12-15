import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  cpSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import productsData from "@/content/products.json";
import { ContentError } from "@/lib/content/mutations";
import { loadContent } from "@/lib/content/repository";
import {
  deleteProduct,
  listingChecklist,
  listingText,
  markListed,
  markUnlisted,
  saveProduct,
  type ProductInput,
} from "@/lib/products/mutations";
import {
  payhipKeyFromUrl,
  productIntegrityIssues,
  productsSchema,
  type Product,
} from "@/lib/products/schema";
import { createProductStore } from "@/lib/products/store.server";
import { crc32 } from "@/lib/products/zip.server";

const content = loadContent();
const seed = () => productsSchema.parse(structuredClone(productsData));
const IMG = "images/collections/dark-fantasy/AVP2_Dark_Fantasy_01_2x.webp";
const NOW = "2026-12-14T10:00:00.000Z";
const input = (over: Partial<ProductInput> = {}): ProductInput => ({
  title: "Dark Fantasy Desktop Set",
  type: "desktop-wallpaper",
  description: "A set of desktop wallpapers.",
  category: "Desktop Wallpapers",
  tags: ["fantasy"],
  status: "draft",
  artworkIds: ["dark-fantasy-01"],
  collectionIds: ["dark-fantasy"],
  previewImages: [IMG],
  files: [IMG],
  coverImage: IMG,
  price: 5,
  ...over,
});

function fieldError(fn: () => unknown, field: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ContentError);
    expect(Object.keys((e as ContentError).fieldErrors)).toContain(field);
    return;
  }
  throw new Error(`expected a field error on ${field}`);
}

describe("seeded AVP products", () => {
  it("are ready to publish with approved prices, reference real artworks and are not marked as listed", () => {
    const products = seed();
    expect(productIntegrityIssues(products, content)).toEqual([]);
    expect(products.length).toBeGreaterThanOrEqual(9);
    for (const p of products) {
      // Ready to publish, but never "published" without a real recorded Payhip listing.
      expect(p.status).toBe("review");
      expect(p.payhip).toEqual({});
    }
    const prices = Object.fromEntries(products.map((p) => [p.id, p.price]));
    expect(prices).toMatchObject({
      "dark-fantasy-phone-wallpapers": 4,
      "surreal-experimental-phone-wallpapers": 4,
      "fantasy-realms-art-pack": 12,
      "avp-2-complete-phone-wallpaper-bundle": 19,
    });
    expect(prices["divine-realms-printable-posters"]).toBeUndefined(); // awaiting price approval
    const types = new Set(products.map((p) => p.type));
    for (const t of [
      "phone-wallpaper",
      "wallpaper-bundle",
      "premium-art-pack",
      "printable-poster",
    ]) {
      expect(types).toContain(t);
    }
  });

  it("sell full-resolution originals or private files, and show only public previews", () => {
    const local = existsSync("studio-files"); // git-ignored; absent in CI
    for (const p of seed()) {
      for (const img of [...p.previewImages, p.coverImage].filter(Boolean) as string[]) {
        expect(img.startsWith("images/"), img).toBe(true);
        expect(existsSync(`public/${img}`), img).toBe(true);
      }
      for (const f of p.files) {
        expect(f.startsWith("originals/collections/") || f.startsWith(`products/${p.id}/`), f).toBe(
          true,
        );
        if (f.startsWith("originals/")) {
          // Every original has a public preview at the same artwork path.
          const preview = `images/${f.slice("originals/".length)}`;
          expect(
            content.artworks.some((a) => a.image === preview),
            f,
          ).toBe(true);
        }
        if (local) expect(existsSync(`studio-files/${f}`), f).toBe(true);
      }
    }
  });
});

describe("product mutations", () => {
  it("creates a product with a unique id and an empty Payhip record", () => {
    const { products, record } = saveProduct(seed(), content, input(), NOW);
    expect(record).toMatchObject({ id: "dark-fantasy-desktop-set", payhip: {}, updatedAt: NOW });
    expect(products.slice(0, -1)).toEqual(seed());
    expect(saveProduct(products, content, input(), NOW).record.id).toBe(
      "dark-fantasy-desktop-set-2",
    );
  });

  it("edits a product while keeping its Payhip listing", () => {
    const listed = markListed(
      seed(),
      content,
      { id: "fantasy-realms-art-pack", url: "https://payhip.com/b/Fr12A" },
      NOW,
    ).products;
    const { record } = saveProduct(
      listed,
      content,
      { ...input({ title: "Renamed" }), id: "fantasy-realms-art-pack" },
      NOW,
    );
    expect(record.title).toBe("Renamed");
    expect(record.payhip).toEqual({
      url: "https://payhip.com/b/Fr12A",
      productKey: "Fr12A",
      listedAt: NOW,
    });
  });

  it("supports multiple files and every product type", () => {
    for (const type of [
      "phone-wallpaper",
      "desktop-wallpaper",
      "printable-poster",
      "digital-art-collection",
      "wallpaper-bundle",
      "premium-art-pack",
    ] as const) {
      const files = content.artworks.slice(0, 5).map((a) => a.image);
      expect(saveProduct(seed(), content, input({ type, files }), NOW).record.files).toHaveLength(
        5,
      );
    }
  });

  it("rejects unsafe or unapproved file paths", () => {
    for (const bad of [
      "../secrets.zip",
      "products/../../.env.zip",
      "images/../../package.json.png",
      "/etc/passwd.png",
      "studio-files/products/x/a.zip",
      "src/content/products.json",
      "products/other-product/pack.zip",
      "images/notes.txt",
      "products/x//a.zip",
    ]) {
      expect(
        () =>
          saveProduct(
            seed(),
            content,
            { ...input({ files: [bad] }), id: "fantasy-realms-art-pack" },
            NOW,
          ),
        bad,
      ).toThrow(ContentError);
    }
  });

  it("only allows a product's own private folder", () => {
    const own = "products/fantasy-realms-art-pack/pack.zip";
    expect(
      saveProduct(
        seed(),
        content,
        { ...input({ files: [own] }), id: "fantasy-realms-art-pack" },
        NOW,
      ).record.files,
    ).toEqual([own]);
    fieldError(
      () =>
        saveProduct(
          seed(),
          content,
          {
            ...input({ files: ["products/dark-fantasy-phone-wallpapers/a.zip"] }),
            id: "fantasy-realms-art-pack",
          },
          NOW,
        ),
      "files",
    );
    fieldError(
      () => saveProduct(seed(), content, input({ files: ["products/new/a.zip"] }), NOW),
      "files",
    );
  });

  it("validates fields and references", () => {
    fieldError(() => saveProduct(seed(), content, input({ title: "" }), NOW), "title");
    fieldError(() => saveProduct(seed(), content, input({ price: -2 }), NOW), "price");
    fieldError(() => saveProduct(seed(), content, input({ price: 2.555 }), NOW), "price");
    fieldError(
      () => saveProduct(seed(), content, input({ type: "mug" as "phone-wallpaper" }), NOW),
      "type",
    );
    fieldError(
      () => saveProduct(seed(), content, input({ artworkIds: ["nope"] }), NOW),
      "artworkIds",
    );
    fieldError(() => saveProduct(seed(), content, input({ files: [IMG, IMG] }), NOW), "files");
    fieldError(
      () => saveProduct(seed(), content, input({ coverImage: "https://x.com/a.png" }), NOW),
      "coverImage",
    );
  });

  it("never lets a product be published without a recorded Payhip listing", () => {
    fieldError(() => saveProduct(seed(), content, input({ status: "published" }), NOW), "status");
    const listed = markListed(
      seed(),
      content,
      { id: "fantasy-realms-art-pack", url: "https://payhip.com/b/Fr12A" },
      NOW,
    ).products;
    const { record } = saveProduct(
      listed,
      content,
      { ...input({ status: "published" }), id: "fantasy-realms-art-pack" },
      NOW,
    );
    expect(record.status).toBe("published");
  });
});

describe("Payhip listing workflow", () => {
  it("records a real product URL and extracts the product key", () => {
    expect(payhipKeyFromUrl("https://payhip.com/b/AbC12")).toBe("AbC12");
    expect(payhipKeyFromUrl("https://payhip.com/Artvisionarystore")).toBeUndefined();
    expect(payhipKeyFromUrl("https://evil.com/b/AbC12")).toBeUndefined();
    const { record } = markListed(
      seed(),
      content,
      { id: "dark-fantasy-phone-wallpapers", url: "https://payhip.com/b/AbC12" },
      NOW,
    );
    expect(record.payhip).toEqual({
      url: "https://payhip.com/b/AbC12",
      productKey: "AbC12",
      listedAt: NOW,
    });
    expect(record.status).toBe("review"); // recording a listing never changes status by itself
  });

  it("refuses non-Payhip links, http links and the storefront URL", () => {
    for (const url of [
      "http://payhip.com/b/AbC12",
      "https://payhip.com.evil.io/b/AbC12",
      "https://example.com/b/AbC12",
      "https://payhip.com/Artvisionarystore",
      "not a url",
    ]) {
      expect(
        () => markListed(seed(), content, { id: "dark-fantasy-phone-wallpapers", url }, NOW),
        url,
      ).toThrow(ContentError);
    }
  });

  it("unlisting removes the record and steps a published product back to review", () => {
    let products = markListed(
      seed(),
      content,
      { id: "fantasy-realms-art-pack", url: "https://payhip.com/b/Fr12A" },
      NOW,
    ).products;
    products = saveProduct(
      products,
      content,
      { ...input({ status: "published" }), id: "fantasy-realms-art-pack" },
      NOW,
    ).products;
    const { record } = markUnlisted(products, content, "fantasy-realms-art-pack", NOW);
    expect(record.payhip).toEqual({});
    expect(record.status).toBe("review");
  });

  it("blocks deleting a product that is recorded as listed", () => {
    const listed = markListed(
      seed(),
      content,
      { id: "fantasy-realms-art-pack", url: "https://payhip.com/b/Fr12A" },
      NOW,
    ).products;
    expect(() => deleteProduct(listed, content, "fantasy-realms-art-pack")).toThrow(
      /live on Payhip/,
    );
    const { products } = deleteProduct(seed(), content, "fantasy-realms-art-pack");
    expect(products.map((p) => p.id)).not.toContain("fantasy-realms-art-pack");
    expect(products).toHaveLength(seed().length - 1);
  });

  it("builds a checklist and paste-ready listing text", () => {
    const pack = seed().find((p) => p.id === "fantasy-realms-art-pack")!;
    expect(listingChecklist(pack).every((c) => c.ok)).toBe(true);
    const poster = seed().find((p) => p.id === "divine-realms-printable-posters")!;
    const todo = listingChecklist(poster)
      .filter((c) => !c.ok)
      .map((c) => c.label);
    expect(todo).toEqual(["Price set"]); // poster price awaits approval
    const missing = listingChecklist(pack, { [pack.files[0]!]: { exists: false } });
    expect(missing.find((c) => c.label === "Downloadable files")?.ok).toBe(false);

    const text = listingText(pack, content);
    expect(text.title).toBe(pack.title);
    expect(text.price).toBe("12.00");
    expect(text.description).toContain("• Beyond the Last Gate");
    expect(text.description).toContain("No physical item will be shipped");
    expect(text.all).toContain("Type: Premium digital art pack");
  });
});

describe("product store (temporary copy)", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "avp-products-"));
    mkdirSync(join(root, "src/content"), { recursive: true });
    writeFileSync(join(root, "src/content/products.json"), JSON.stringify(seed(), null, 2) + "\n");
    mkdirSync(join(root, "public/images/collections/dark-fantasy"), { recursive: true });
    cpSync(
      "public/images/collections/dark-fantasy",
      join(root, "public/images/collections/dark-fantasy"),
      { recursive: true },
    );
    // Stand-in originals for the fixture (real originals are git-ignored and local-only).
    cpSync(
      "public/images/collections/dark-fantasy",
      join(root, "studio-files/originals/collections/dark-fantasy"),
      { recursive: true },
    );
    writeFileSync(join(root, "secret.png"), "top secret");
  });
  const source = (f: string) =>
    join(root, f.startsWith("originals/") ? "studio-files" : "public", f);
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("reports file name, format and size, and lists private files", async () => {
    const store = createProductStore(root);
    const info = await store.info(IMG);
    expect(info).toMatchObject({
      name: "AVP2_Dark_Fantasy_01_2x.webp",
      format: "WEBP",
      exists: true,
      private: false,
    });
    expect(info.size).toBe(readFileSync(`public/${IMG}`).length);
    expect((await store.info("products/demo/missing.zip")).exists).toBe(false);

    mkdirSync(join(root, "studio-files/products/demo"), { recursive: true });
    writeFileSync(join(root, "studio-files/products/demo/pack.zip"), "zipdata");
    writeFileSync(join(root, "studio-files/products/demo/notes.txt"), "ignored");
    const files = await store.listPrivateFiles("demo");
    expect(files.map((f) => [f.path, f.size, f.private])).toEqual([
      ["products/demo/pack.zip", 7, true],
    ]);
    await expect(store.listPrivateFiles("../escape")).rejects.toThrow();
  });

  it("refuses symlinks that point outside the approved folders", async () => {
    const store = createProductStore(root);
    mkdirSync(join(root, "studio-files/products/demo"), { recursive: true });
    symlinkSync(join(root, "secret.png"), join(root, "studio-files/products/demo/link.png"));
    await expect(store.info("products/demo/link.png")).rejects.toThrow(/outside the approved/);
    // Listing skips symlinks entirely, so they can never be offered as product files.
    expect(await store.listPrivateFiles("demo")).toEqual([]);
  });

  it("builds an uncompressed ZIP whose files are byte-identical to the originals", async () => {
    const store = createProductStore(root);
    const product = seed().find((p) => p.id === "dark-fantasy-phone-wallpapers")!;
    const before = product.files.map((f) => readFileSync(source(f)));
    const built = await store.buildPackage(product);
    expect(built).toMatchObject({
      path: "studio-files/packages/dark-fantasy-phone-wallpapers.zip",
      count: 4,
    });
    const zip = readFileSync(join(root, built.path));
    // Walk the local headers: STORE method, correct CRC, identical bytes.
    let offset = 0;
    const names: string[] = [];
    for (let i = 0; i < 4; i++) {
      expect(zip.readUInt32LE(offset)).toBe(0x04034b50);
      expect(zip.readUInt16LE(offset + 8)).toBe(0);
      const size = zip.readUInt32LE(offset + 18);
      const nameLen = zip.readUInt16LE(offset + 26);
      names.push(zip.toString("utf8", offset + 30, offset + 30 + nameLen));
      const data = zip.subarray(offset + 30 + nameLen, offset + 30 + nameLen + size);
      expect(Buffer.compare(data, before[i]!)).toBe(0);
      expect(zip.readUInt32LE(offset + 14)).toBe(crc32(data));
      offset += 30 + nameLen + size;
    }
    expect(names).toEqual(product.files.map((f) => f.split("/").at(-1)));
    // Originals untouched.
    product.files.forEach((f, i) =>
      expect(Buffer.compare(readFileSync(source(f)), before[i]!)).toBe(0),
    );
  });

  it("saves atomically, rejects missing files and stale revisions", async () => {
    const store = createProductStore(root);
    const { revision } = await store.read();
    const before = readFileSync(join(root, "src/content/products.json"), "utf8");
    await expect(
      store.update(revision, content, (p) =>
        saveProduct(
          p,
          content,
          input({ files: ["images/collections/dark-fantasy/missing.webp"] }),
          NOW,
        ),
      ),
    ).rejects.toThrow(/File not found/);
    expect(readFileSync(join(root, "src/content/products.json"), "utf8")).toBe(before);

    const saved = await store.update(revision, content, (p) =>
      saveProduct(p, content, input(), NOW),
    );
    expect((await store.read()).products.at(-1)?.id).toBe("dark-fantasy-desktop-set");
    await expect(store.update(revision, content, (p) => ({ products: p }))).rejects.toThrow(
      /changed since/,
    );
    expect((await store.read()).revision).toBe(saved.revision);
  });

  it("treats a missing products file as an empty list", async () => {
    rmSync(join(root, "src/content/products.json"));
    expect((await createProductStore(root).read()).products).toEqual([] as Product[]);
  });
});

describe("product code stays out of the public site", () => {
  it("is only imported by the dev-only studio", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const p = `${dir}/${n}`;
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    const offenders = walk("src")
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => !/^src\/(lib\/products|lib\/brand|components\/studio|test)\//.test(f))
      .filter((f) => /@\/lib\/products|content\/products\.json/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("runs product server functions only through the dev/local guard", () => {
    const src = readFileSync("src/lib/products/products-api.ts", "utf8");
    expect(src).toMatch(/await import\("\.\/products-guard\.server"\)/);
    expect(src).not.toMatch(/^import .*\.server/m);
    expect(readFileSync("src/lib/products/products-guard.server.ts", "utf8")).toContain(
      "await localStore()",
    );
    expect(src).not.toMatch(/fetch\(|payhip\.com\/api/i);
  });

  it("keeps private product files out of git", () => {
    expect(readFileSync(".gitignore", "utf8")).toMatch(/^studio-files\/$/m);
  });
});
