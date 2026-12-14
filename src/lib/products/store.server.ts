import { createHash } from "node:crypto";
import { mkdir, open, readdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { writeFileAtomic } from "@/lib/fs-atomic.server";
import { ContentError } from "@/lib/content/mutations";
import type { ContentData } from "@/lib/content/schema";
import {
  DOWNLOAD_EXTENSIONS,
  productIntegrityIssues,
  productsSchema,
  type Product,
} from "./schema";
import { imageSize } from "./image-size";
import { packageReadme } from "./readme";
import { toStorefront } from "./storefront";
import { createStoredZip } from "./zip.server";

/**
 * Server-only product store (local development).
 *
 * - Product records: src/content/products.json (never imported by the public site).
 * - Private downloads: studio-files/products/<product-id>/ — outside public/, so
 *   never deployed, and git-ignored because the repository is public.
 * - Built packages: studio-files/packages/<product-id>.zip.
 * File references are resolved with realpath and must stay inside an approved
 * root, so ".." or symlinks cannot reach other files. Originals are only read.
 */

export type FileInfo = {
  path: string;
  name: string;
  format: string;
  size: number;
  exists: boolean;
  private: boolean;
  /** Pixel dimensions for images (read from the header only). */
  width?: number;
  height?: number;
};

export type ProductStore = ReturnType<typeof createProductStore>;

export function createProductStore(root = process.cwd()) {
  const productsFile = path.join(root, "src", "content", "products.json");
  // Public, customer-safe feed derived from products (only live Payhip listings).
  const storefrontFile = path.join(root, "src", "content", "storefront.json");
  const studioFiles = path.join(root, "studio-files");
  const privateRoot = path.join(studioFiles, "products");
  const packagesRoot = path.join(studioFiles, "packages");
  const publicRoot = path.join(root, "public");
  let queue: Promise<unknown> = Promise.resolve();

  async function readRaw() {
    try {
      return await readFile(productsFile, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return "[]\n";
      throw error;
    }
  }
  const revisionOf = (raw: string) => createHash("sha256").update(raw).digest("hex").slice(0, 16);

  async function read() {
    const raw = await readRaw();
    return { products: productsSchema.parse(JSON.parse(raw)), revision: revisionOf(raw) };
  }

  /** Maps a stored reference to an absolute path inside its approved root, or throws. */
  async function resolveRef(ref: string, { mustExist = true } = {}) {
    const isOriginal = ref.startsWith("originals/");
    const isPrivate = ref.startsWith("products/") || isOriginal;
    const base = isPrivate ? studioFiles : publicRoot;
    const rootDir = isOriginal
      ? path.join(studioFiles, "originals")
      : isPrivate
        ? privateRoot
        : path.join(publicRoot, "images");
    if (!isPrivate && !ref.startsWith("images/"))
      throw new ContentError(`Unsupported file location: ${ref}`);
    const full = path.resolve(base, ref);
    if (!full.startsWith(rootDir + path.sep)) {
      throw new ContentError(`File is outside the approved folders: ${ref}`, {
        files: "Invalid file path",
      });
    }
    try {
      const real = await realpath(full);
      const realRoot = await realpath(rootDir);
      if (!real.startsWith(realRoot + path.sep)) {
        throw new ContentError(`File links outside the approved folders: ${ref}`, {
          files: "Invalid file path",
        });
      }
      return { full: real, isPrivate, exists: true };
    } catch (error) {
      if (error instanceof ContentError) throw error;
      if (mustExist) {
        throw new ContentError(`File not found: ${ref}`, { files: `No file at ${ref}` });
      }
      return { full, isPrivate, exists: false };
    }
  }

  async function info(ref: string): Promise<FileInfo> {
    const { full, isPrivate, exists } = await resolveRef(ref, { mustExist: false });
    const size = exists ? (await stat(full)).size : 0;
    let dims: { width: number; height: number } | undefined;
    if (exists && /\.(webp|png|jpe?g)$/i.test(ref)) {
      const handle = await open(full, "r");
      try {
        const head = new Uint8Array(65536);
        const { bytesRead } = await handle.read(head, 0, head.length, 0);
        dims = imageSize(head.subarray(0, bytesRead));
      } finally {
        await handle.close();
      }
    }
    return {
      ...(dims ?? {}),
      path: ref,
      name: path.basename(ref),
      format: path.extname(ref).slice(1).toUpperCase(),
      size,
      exists,
      private: isPrivate,
    };
  }

  async function assertReferencesExist(product: Product) {
    for (const ref of product.files) await resolveRef(ref);
    for (const img of [product.coverImage, ...product.previewImages].filter(Boolean) as string[]) {
      await resolveRef(img).catch(() => {
        throw new ContentError(`Image not found: public/${img}`, {
          [img === product.coverImage ? "coverImage" : "previewImages"]: `No file at public/${img}`,
        });
      });
    }
  }

  function update<T extends { products: Product[]; record?: Product }>(
    expectedRevision: string,
    content: ContentData,
    change: (products: Product[]) => T,
  ): Promise<T & { revision: string }> {
    const run = async () => {
      const current = await read();
      if (current.revision !== expectedRevision) {
        throw new ContentError(
          "Products changed since this page loaded (another tab or a file edit). Reload and try again.",
        );
      }
      const result = change(current.products);
      const products = productsSchema.parse(result.products);
      const issues = productIntegrityIssues(products, content);
      if (issues.length) throw new ContentError(issues[0]!.message);
      if (result.record && products.some((p) => p.id === result.record!.id)) {
        await assertReferencesExist(result.record);
      }
      const text = JSON.stringify(products, null, 2) + "\n";
      await mkdir(path.dirname(productsFile), { recursive: true });
      await writeStorefront(products, content);
      await writeFileAtomic(productsFile, text);
      return { ...result, products, revision: revisionOf(text) };
    };
    const job = queue.then(run, run);
    queue = job.catch(() => undefined);
    return job;
  }

  /** Regenerates storefront.json only when the generated JSON differs. */
  async function writeStorefront(products: Product[], content: ContentData) {
    const next = JSON.stringify(toStorefront(products, content), null, 2) + "\n";
    const current = await readFile(storefrontFile, "utf8").catch(() => "");
    if (current !== next) await writeFileAtomic(storefrontFile, next);
  }

  /** Files currently in a product's private folder (created on first use). */
  async function listPrivateFiles(productId: string): Promise<FileInfo[]> {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(productId))
      throw new ContentError("Invalid product id.");
    const dir = path.join(privateRoot, productId);
    await mkdir(dir, { recursive: true });
    const out: FileInfo[] = [];
    const ext = new RegExp(`\\.(?:${DOWNLOAD_EXTENSIONS.join("|")})$`, "i");
    async function walk(d: string) {
      for (const entry of await readdir(d, { withFileTypes: true })) {
        const full = path.join(d, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (entry.isFile() && ext.test(entry.name) && !/[:?#*"<>|\\]/.test(entry.name)) {
          const ref = path.relative(studioFiles, full).split(path.sep).join("/");
          out.push(await info(ref));
        }
      }
    }
    await walk(dir);
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  /**
   * Builds studio-files/packages/<id>.zip from the product's files, stored
   * without compression so every file is byte-for-byte identical to its source.
   */
  async function buildPackage(product: Product) {
    const sources = product.files.filter((f) => !/\.zip$/i.test(f));
    if (sources.length === 0) {
      throw new ContentError("Add image or document files to the product before building a ZIP.");
    }
    const used = new Set<string>();
    const entries = [];
    for (const ref of sources) {
      const { full } = await resolveRef(ref);
      let name = path.basename(ref);
      for (let n = 2; used.has(name.toLowerCase()); n++) {
        const ext = path.extname(ref);
        name = `${path.basename(ref, ext)}-${n}${ext}`;
      }
      used.add(name.toLowerCase());
      entries.push({ name, data: new Uint8Array(await readFile(full)) });
    }
    const readme = packageReadme(
      product,
      entries.map((e) => ({ name: e.name, ...(imageSize(e.data) ?? {}) })),
    );
    if (!used.has("readme.txt"))
      entries.push({ name: "README.txt", data: new TextEncoder().encode(readme) });
    const zip = createStoredZip(entries);
    await mkdir(packagesRoot, { recursive: true });
    const file = path.join(packagesRoot, `${product.id}.zip`);
    await writeFileAtomic(file, zip);
    return {
      path: path.relative(root, file).split(path.sep).join("/"),
      size: zip.length,
      count: entries.length - (used.has("readme.txt") ? 0 : 1),
    };
  }

  async function packageInfo(productId: string) {
    try {
      const s = await stat(path.join(packagesRoot, `${productId}.zip`));
      return {
        path: `studio-files/packages/${productId}.zip`,
        size: s.size,
        builtAt: s.mtime.toISOString(),
      };
    } catch {
      return undefined;
    }
  }

  return {
    read,
    update,
    info,
    listPrivateFiles,
    buildPackage,
    packageInfo,
    paths: { productsFile, storefrontFile, privateRoot },
    writeStorefront,
  };
}
