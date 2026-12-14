import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  artworkInputSchema,
  collectionInputSchema,
  ContentError,
  deleteCollection,
  moveCollection,
  saveArtwork,
  saveCollection,
} from "./mutations";
import type { ContentData } from "./schema";

/**
 * Studio server functions. They run only in the Vite dev server's Node process:
 * - every handler refuses to run outside development;
 * - the file store is imported dynamically inside the DEV branch, so production
 *   bundles never contain file-writing code;
 * - requests must come from a same-origin localhost page.
 * The only module that imports this file is the dev-only studio UI.
 */

export type StudioResult<T> =
  | ({ ok: true; message: string; revision: string; data: ContentData } & T)
  | { ok: false; message: string; fieldErrors: Record<string, string> };

type Store = import("./store.server").ContentStore;
let sharedStore: Store | undefined; // one store, so all writes share one queue

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Accepts only requests addressed to localhost (blocks DNS-rebinding hosts) that
 * come from the same origin (blocks other websites posting to the dev server).
 */
export function isAllowedStudioRequest(request: Request): boolean {
  const url = new URL(request.url);
  if (!LOCAL_HOSTS.has(url.hostname)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  return origin === null || origin === url.origin;
}

/** Dev-only, local-request-only access to the content store. Shared by product functions. */
export async function localStore() {
  if (!import.meta.env.DEV) throw new Error("The studio is only available in local development.");
  const { getRequest } = await import("@tanstack/react-start/server");
  if (!isAllowedStudioRequest(getRequest())) {
    throw new Error("Studio requests are accepted only from this machine's own studio pages.");
  }
  if (!sharedStore) {
    const { createContentStore } = await import("./store.server");
    sharedStore = createContentStore();
  }
  return sharedStore;
}

export async function guarded<T extends object>(
  action: () => Promise<{ data: ContentData; revision: string } & T>,
  message: (r: T) => string,
): Promise<StudioResult<T>> {
  try {
    const result = await action();
    return { ok: true, message: message(result), ...result };
  } catch (error) {
    if (error instanceof ContentError) {
      return { ok: false, message: error.message, fieldErrors: error.fieldErrors };
    }
    if (error instanceof z.ZodError) {
      return { ok: false, message: "The content did not pass validation.", fieldErrors: {} };
    }
    console.error("[studio]", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Something went wrong while saving.",
      fieldErrors: {},
    };
  }
}

export const fetchStudioContent = createServerFn({ method: "GET" }).handler(async () => {
  const store = await localStore();
  const [{ data, revision }, images] = await Promise.all([store.read(), store.listImages()]);
  return { data, revision, images };
});

const revision = z.string().regex(/^[a-f0-9]{16}$/);

export const saveArtworkFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, artwork: artworkInputSchema }))
  .handler(async ({ data: input }) => {
    const store = await localStore();
    return guarded(
      () => store.update(input.revision, (d) => saveArtwork(d, input.artwork)),
      (r) => `Saved “${r.record.title}”.`,
    );
  });

export const saveCollectionFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, collection: collectionInputSchema }))
  .handler(async ({ data: input }) => {
    const store = await localStore();
    return guarded(
      () => store.update(input.revision, (d) => saveCollection(d, input.collection)),
      (r) => `Saved “${r.record.name}”.`,
    );
  });

export const moveCollectionFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, id: z.string(), direction: z.enum(["up", "down"]) }))
  .handler(async ({ data: input }) => {
    const store = await localStore();
    return guarded(
      () => store.update(input.revision, (d) => moveCollection(d, input.id, input.direction)),
      () => "Collection order updated.",
    );
  });

export const deleteCollectionFn = createServerFn({ method: "POST" })
  .validator(z.object({ revision, id: z.string(), reassignTo: z.string().optional() }))
  .handler(async ({ data: input }) => {
    const store = await localStore();
    return guarded(
      () => store.update(input.revision, (d) => deleteCollection(d, input.id, input.reassignTo)),
      (r) =>
        r.moved > 0 ? `Collection deleted; ${r.moved} artwork(s) moved.` : "Collection deleted.",
    );
  });
