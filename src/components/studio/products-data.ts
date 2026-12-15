import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import { fetchProducts, type ProductResult } from "@/lib/products/products-api";

export const PRODUCTS_QUERY_KEY = ["studio-products"] as const;
export type ProductsSnapshot = Awaited<ReturnType<typeof fetchProducts>>;

/** Loads products and the content they reference from the local dev server. */
export function useProducts() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PRODUCTS_QUERY_KEY,
    queryFn: () => fetchProducts(),
    staleTime: 5_000,
  });
  const reload = useCallback(
    () => queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY }),
    [queryClient],
  );
  /** Folds a successful save into the cache, then refreshes file and package details. */
  const apply = useCallback(
    (result: ProductResult<object>) => {
      if (!result.ok) return;
      queryClient.setQueryData<ProductsSnapshot>(PRODUCTS_QUERY_KEY, (prev) =>
        prev ? { ...prev, products: result.products, revision: result.revision } : prev,
      );
      void reload();
    },
    [queryClient, reload],
  );
  return { snapshot: query.data, error: query.error, isLoading: query.isLoading, apply, reload };
}

/** Runs a product action and reports the outcome as a toast. */
export async function runProductAction<T extends object>(
  action: () => Promise<ProductResult<T>>,
): Promise<ProductResult<T>> {
  try {
    const result = await action();
    if (result.ok) toast.success(result.message);
    else toast.error(result.message);
    return result;
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? `Could not save: ${error.message}`
        : "Could not reach the local studio server. Is `bun run dev` running?";
    toast.error(message);
    return { ok: false, message, fieldErrors: {} };
  }
}

export async function copyText(label: string, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied.`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}. Select the text and copy it manually.`);
  }
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 ? 0 : 1)} ${units[i]}`;
}
