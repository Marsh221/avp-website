import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ContentError } from "@/lib/content/mutations";
import { localStore } from "@/lib/content/studio-api";
import {
  deleteProduct,
  listingInputSchema,
  markListed,
  markUnlisted,
  productInputSchema,
  saveProduct,
} from "./mutations";
import type { Product } from "./schema";

/**
 * Product server functions — same protections as the content studio:
 * dev-only, same-origin localhost requests only, and the file-system store is
 * loaded dynamically inside the DEV branch so production never contains it.
 * Nothing here talks to Payhip: Payhip has no official product API, so listing
 * is a manual step recorded by the owner.
 */

type ProductStore = import("./store.server").ProductStore;
let sharedProducts: ProductStore | undefined;

async function stores() {
  const content = await localStore(); // throws outside DEV or for non-local requests
  if (!sharedProducts) {
    const { createProductStore } = await import("./store.server");
    sharedProducts = createProductStore();
  }
  return { content, products: sharedProducts };
}

export type ProductResult<T = object> =
  | ({ ok: true; message: string; revision: string; products: Product[] } & T)
  | { ok: false; message: string; fieldErrors: Record<string, string> };

async function guard<T extends object>(
  action: () => Promise<{ products: Product[]; revision: string } & T>,
  message: (r: T) => string,
): Promise<ProductResult<T>> {
  try {
    const result = await action();
    return { ok: true, message: message(result), ...result };
  } catch (error) {
    if (error instanceof ContentError) {
      return { ok: false, message: error.message, fieldErrors: error.fieldErrors };
    }
    console.error("[studio products]", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Something went wrong.",
      fieldErrors: {},
    };
  }
}

/** Loads products plus everything the editor needs (artworks, images, file sizes, packages). */
export const fetchProducts = createServerFn({ method: "GET" }).handler(async () => {
  const s = await stores();
  const [{ products, revision }, content, images] = await Promise.all([
    s.products.read(),
    s.content.read(),
    s.content.listImages(),
  ]);
  const refs = [...new Set(products.flatMap((p) => p.files))];
  const files = Object.fromEntries(
    await Promise.all(refs.map(async (r) => [r, await s.products.info(r)] as const)),
  );
  const packages = Object.fromEntries(
    (
      await Promise.all(
        products.map(async (p) => [p.id, await s.products.packageInfo(p.id)] as const),
      )
    ).filter(([, v]) => v),
  );
  return { products, revision, content: content.data, images, files, packages };
});

const revision = z.string().regex(/^[a-f0-9]{16}$/);

export const saveProductFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, product: productInputSchema }))
  .handler(async ({ data: input }) => {
    const s = await stores();
    const { data: content } = await s.content.read();
    return guard(
      () =>
        s.products.update(input.revision, content, (p) => saveProduct(p, content, input.product)),
      (r) => `Saved “${r.record.title}”.`,
    );
  });

export const deleteProductFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, id: z.string() }))
  .handler(async ({ data: input }) => {
    const s = await stores();
    const { data: content } = await s.content.read();
    return guard(
      () => s.products.update(input.revision, content, (p) => deleteProduct(p, content, input.id)),
      (r) => `Deleted “${r.record.title}”. Its private files were left in place.`,
    );
  });

export const markListedFn = createServerFn({ method: "POST" })
  .validator(listingInputSchema.extend({ revision }))
  .handler(async ({ data: { revision: rev, ...listing } }) => {
    const s = await stores();
    const { data: content } = await s.content.read();
    return guard(
      () => s.products.update(rev, content, (p) => markListed(p, content, listing)),
      (r) => `Recorded “${r.record.title}” as listed on Payhip.`,
    );
  });

export const markUnlistedFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, id: z.string() }))
  .handler(async ({ data: input }) => {
    const s = await stores();
    const { data: content } = await s.content.read();
    return guard(
      () => s.products.update(input.revision, content, (p) => markUnlisted(p, content, input.id)),
      (r) => `“${r.record.title}” is no longer recorded as listed.`,
    );
  });

/** Lists files in a product's private folder (studio-files/products/<id>/). */
export const listProductFilesFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const s = await stores();
    try {
      return {
        ok: true as const,
        files: await s.products.listPrivateFiles(id),
        folder: `studio-files/products/${id}/`,
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Could not list files.",
      };
    }
  });

/** Builds an uncompressed ZIP of the product's saved files into studio-files/packages/. */
export const buildPackageFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const s = await stores();
    try {
      const { products } = await s.products.read();
      const product = products.find((p) => p.id === id);
      if (!product) throw new ContentError(`Product "${id}" no longer exists.`);
      const built = await s.products.buildPackage(product);
      return {
        ok: true as const,
        message: `Built ${built.path} (${built.count} files, uncompressed).`,
        package: { ...built, builtAt: new Date().toISOString() },
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : "Could not build the package.",
      };
    }
  });
