import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const COOKIE = "avp-studio-session";
const SESSION_SECONDS = 60 * 60 * 12;

function configuration() {
  const password = process.env.AVP_STUDIO_PASSWORD;
  const secret = process.env.AVP_STUDIO_SESSION_SECRET;
  return password && password.length >= 16 && secret && secret.length >= 32 ? { password, secret } : null;
}

function signature(expires: string, secret: string) {
  return createHmac("sha256", secret).update(expires).digest("hex");
}

function validSession(token: string | undefined, secret: string) {
  if (!token) return false;
  const [expires, supplied] = token.split(".");
  if (!expires || !supplied || !/^\d+$/.test(expires) || Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  const expected = signature(expires, secret);
  const a = Buffer.from(supplied, "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const getStudioSessionState = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const config = configuration();
  if (!config) return { configured: false, authenticated: false };
  return { configured: true, authenticated: validSession(getCookie(COOKIE), config.secret) };
});

export const loginStudio = createServerFn({ method: "POST" })
  .validator(z.object({ password: z.string().min(1).max(256) }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const config = configuration();
    if (!config) return { ok: false as const, reason: "not_configured" as const };
    const supplied = Buffer.from(data.password);
    const expected = Buffer.from(config.password);
    const matches = supplied.length === expected.length && timingSafeEqual(supplied, expected);
    if (!matches) return { ok: false as const, reason: "invalid" as const };
    const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
    setCookie(COOKIE, `${expires}.${signature(expires, config.secret)}`, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    return { ok: true as const };
  });

export const logoutStudio = createServerFn({ method: "POST" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  deleteCookie(COOKIE, { path: "/" });
  return { ok: true };
});
