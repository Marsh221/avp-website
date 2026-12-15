const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Accepts only requests addressed to localhost (blocks DNS-rebinding hosts) that
 * come from the same origin (blocks other websites posting to the dev server).
 * Pure function: safe to import anywhere (used by tests and the server guard).
 */
export function isAllowedStudioRequest(request: Request): boolean {
  const url = new URL(request.url);
  if (!LOCAL_HOSTS.has(url.hostname)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  return origin === null || origin === url.origin;
}
