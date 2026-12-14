import { createHash, randomBytes } from "node:crypto";
import { access, open, readdir, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { ContentError } from "./mutations";
import { contentSchema, type ContentData } from "./schema";

/**
 * Server-only JSON content store (local development). Never import this from
 * browser code: it is loaded by the studio server functions behind a DEV guard.
 *
 * - Only the two fixed files below are ever written; callers cannot pass paths.
 * - Every write is validated, written to a temp file, fsynced, then renamed over
 *   the original (atomic on the same file system).
 * - Writes are serialised and guarded by a revision hash so a stale form cannot
 *   overwrite newer content.
 */
export type ContentStore = ReturnType<typeof createContentStore>;

export function createContentStore(root = process.cwd()) {
  const contentDir = path.join(root, "src", "content");
  const publicDir = path.join(root, "public");
  const files = {
    collections: path.join(contentDir, "collections.json"),
    artworks: path.join(contentDir, "artworks.json"),
  } as const;
  let queue: Promise<unknown> = Promise.resolve();

  async function readRaw() {
    const [collections, artworks] = await Promise.all([
      readFile(files.collections, "utf8"),
      readFile(files.artworks, "utf8"),
    ]);
    return { collections, artworks };
  }

  const revisionOf = (raw: { collections: string; artworks: string }) =>
    createHash("sha256")
      .update(raw.collections)
      .update("\0")
      .update(raw.artworks)
      .digest("hex")
      .slice(0, 16);

  async function read(): Promise<{ data: ContentData; revision: string }> {
    const raw = await readRaw();
    const data = contentSchema.parse({
      collections: JSON.parse(raw.collections),
      artworks: JSON.parse(raw.artworks),
    });
    return { data, revision: revisionOf(raw) };
  }

  async function writeAtomic(file: string, text: string) {
    const tmp = path.join(
      path.dirname(file),
      `.${path.basename(file)}.${randomBytes(6).toString("hex")}.tmp`,
    );
    const handle = await open(tmp, "wx", 0o644);
    try {
      await handle.writeFile(text, "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      await rename(tmp, file);
    } catch (error) {
      await rm(tmp, { force: true });
      throw error;
    }
  }

  async function assertImagesExist(data: ContentData) {
    const paths = new Set([
      ...data.collections.map((c) => c.coverImage),
      ...data.artworks.map((a) => a.image),
    ]);
    for (const rel of paths) {
      const full = path.resolve(publicDir, rel);
      if (!full.startsWith(publicDir + path.sep)) {
        throw new ContentError("Image path is outside public/.", { image: "Invalid image path" });
      }
      try {
        await access(full);
      } catch {
        throw new ContentError(`Image file not found: public/${rel}`, {
          image: `No file at public/${rel}`,
          coverImage: `No file at public/${rel}`,
        });
      }
    }
  }

  /**
   * Applies `change` to the current content and saves the result, but only if
   * the files still match `expectedRevision`.
   */
  function update<T extends { data: ContentData }>(
    expectedRevision: string,
    change: (data: ContentData) => T,
  ): Promise<T & { revision: string }> {
    const run = async () => {
      const current = await read();
      if (current.revision !== expectedRevision) {
        throw new ContentError(
          "The content changed since this page loaded (another tab or a file edit). Reload and try again.",
        );
      }
      const result = change(current.data);
      const data = contentSchema.parse(result.data);
      await assertImagesExist(data);
      const next = {
        collections: JSON.stringify(data.collections, null, 2) + "\n",
        artworks: JSON.stringify(data.artworks, null, 2) + "\n",
      };
      const before = await readRaw();
      if (next.artworks !== before.artworks) await writeAtomic(files.artworks, next.artworks);
      if (next.collections !== before.collections)
        await writeAtomic(files.collections, next.collections);
      return { ...result, data, revision: revisionOf(next) };
    };
    const job = queue.then(run, run);
    queue = job.catch(() => undefined);
    return job;
  }

  /** Lists image files under public/images for the form pickers. */
  async function listImages(): Promise<string[]> {
    const out: string[] = [];
    async function walk(dir: string) {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (/\.(webp|png|jpe?g|avif)$/i.test(entry.name) && !/[\s:?#]/.test(entry.name)) {
          out.push(path.relative(publicDir, full).split(path.sep).join("/"));
        }
      }
    }
    await walk(path.join(publicDir, "images"));
    return out.sort();
  }

  return { read, update, listImages, files };
}
