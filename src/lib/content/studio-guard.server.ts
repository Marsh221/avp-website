import { getRequest } from "@tanstack/react-start/server";
import { isAllowedStudioRequest } from "./request-guard";
import { createContentStore, type ContentStore } from "./store.server";

/**
 * Server-only studio guard. Load it ONLY with `await import()` inside a
 * createServerFn handler: handler bodies are stripped from the browser bundle,
 * so this module (and @tanstack/react-start/server) never reaches client code.
 */
let sharedStore: ContentStore | undefined; // one store, so all writes share one queue

/** Dev-only, local-request-only access to the content store. */
export async function localStore(): Promise<ContentStore> {
  if (!import.meta.env.DEV) throw new Error("The studio is only available in local development.");
  if (!isAllowedStudioRequest(getRequest())) {
    throw new Error("Studio requests are accepted only from this machine's own studio pages.");
  }
  sharedStore ??= createContentStore();
  return sharedStore;
}
