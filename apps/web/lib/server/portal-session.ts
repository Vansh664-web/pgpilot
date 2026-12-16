import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const PORTAL_COOKIE = "pgpilot_portal_session";
export const PORTAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

type PortalTokenPayload = { tid: string; exp: number };

function sessionSecret(): string | null {
  const secret = process.env.PORTAL_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.length < 16) return null;
  return secret;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function portalCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Create a signed portal session cookie value. Returns null if no secret is configured. */
export function createPortalSession(tenantId: string): { name: string; value: string; options: ReturnType<typeof portalCookieOptions> } | null {
  const secret = sessionSecret();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({ tid: tenantId, exp: Math.floor(Date.now() / 1000) + PORTAL_COOKIE_MAX_AGE } satisfies PortalTokenPayload),
    "utf8"
  ).toString("base64url");
  const value = `${payload}.${sign(payload, secret)}`;
  return { name: PORTAL_COOKIE, value, options: portalCookieOptions(PORTAL_COOKIE_MAX_AGE) };
}

/** Returns the verified tenant id from the signed HttpOnly cookie, or null. */
export function readPortalSession(req: NextRequest): { tenantId: string } | null {
  const raw = req.cookies.get(PORTAL_COOKIE)?.value;
  if (!raw) return null;
  const secret = sessionSecret();
  if (!secret) return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0 || dot === raw.length - 1) return null;
  const payload = raw.slice(0, dot);
  const provided = raw.slice(dot + 1);
  const expected = sign(payload, secret);
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<PortalTokenPayload>;
    if (typeof parsed.tid !== "string" || !parsed.tid) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return { tenantId: parsed.tid };
  } catch {
    return null;
  }
}

/** Constant-time comparison for short secrets such as PINs. */
export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
