import { toast } from "sonner";
import type { StudioResult } from "@/lib/content/studio-api";

/**
 * Runs a server action and reports the outcome. Returns the result so callers
 * can close forms on success or show field errors on failure.
 */
export async function runAction<T extends object>(
  action: () => Promise<StudioResult<T>>,
): Promise<StudioResult<T>> {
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
