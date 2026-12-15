import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ASSET_DIR, allowedAssetFiles } from "./payhip-kit";

/**
 * Saves a rendered Payhip kit PNG into brand-assets/payhip/. Dev-only and
 * local-request-only (via localStore). Only known kit file names are accepted,
 * and the data must be a real PNG, so this cannot write arbitrary files.
 */

const MAX_BYTES = 20 * 1024 * 1024;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function decodePng(base64: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error("Image data is not valid base64.");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  if (bytes.length > MAX_BYTES) throw new Error("Image is larger than 20 MB.");
  if (!PNG_SIGNATURE.every((b, i) => bytes[i] === b)) throw new Error("Image data is not a PNG.");
  return bytes;
}

export const saveBrandAssetFn = createServerFn({ method: "POST" })
  .validator(
    z.object({
      file: z.string().regex(/^[a-z0-9-]+\.png$/),
      data: z.string().max(Math.ceil((MAX_BYTES * 4) / 3) + 4),
    }),
  )
  .handler(async ({ data: input }) => {
    const { localStore } = await import("@/lib/content/studio-guard.server");
    await localStore(); // throws outside development or for non-local requests
    try {
      const { readFile, mkdir } = await import("node:fs/promises");
      const path = await import("node:path");
      const { writeFileAtomic } = await import("@/lib/fs-atomic.server");
      const products = JSON.parse(
        await readFile(path.join(process.cwd(), "src/content/products.json"), "utf8"),
      ) as { id: string }[];
      if (!allowedAssetFiles(products.map((p) => p.id)).has(input.file)) {
        return { ok: false as const, message: `Unknown kit file: ${input.file}` };
      }
      const bytes = decodePng(input.data);
      const dir = path.join(process.cwd(), ASSET_DIR);
      await mkdir(dir, { recursive: true });
      await writeFileAtomic(path.join(dir, input.file), bytes);
      return {
        ok: true as const,
        message: `Saved ${ASSET_DIR}/${input.file}`,
        path: `${ASSET_DIR}/${input.file}`,
        size: bytes.length,
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Could not save the image.",
      };
    }
  });
