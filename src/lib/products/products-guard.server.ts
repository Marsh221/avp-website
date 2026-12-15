import { localStore } from "@/lib/content/studio-guard.server";
import { createProductStore, type ProductStore } from "./store.server";

/**
 * Server-only: load with `await import()` inside createServerFn handlers only.
 * Runs the dev/local request guard, then returns the shared stores.
 */
let sharedProducts: ProductStore | undefined;

export async function stores() {
  const content = await localStore(); // throws outside DEV or for non-local requests
  sharedProducts ??= createProductStore();
  return { content, products: sharedProducts };
}
