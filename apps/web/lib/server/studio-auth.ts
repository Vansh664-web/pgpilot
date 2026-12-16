import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { anonServerClient, serviceClient } from "@/lib/supabase/service";

export const STUDIO_COOKIE = "pgpilot_session";

export function timingSafeStringEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const aa = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (aa.length !== bb.length) return false;
  return timingSafeEqual(aa, bb);
}

export function readBearer(req: Request): string | null {
  const header = req.headers.get("authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export function readStudioToken(req: NextRequest | Request): string | null {
  const bearer = readBearer(req);
  if (bearer) return bearer;
  // NextRequest has cookies; Request may not in all contexts.
  const maybe = req as NextRequest;
  const cookie = typeof maybe.cookies?.get === "function" ? maybe.cookies.get(STUDIO_COOKIE)?.value : null;
  return cookie?.trim() || null;
}

export async function requireStudioUser(req: NextRequest | Request) {
  const token = readStudioToken(req);
  if (!token) return { ok: false as const, status: 401, error: "Authentication required" };
  const anon = anonServerClient();
  if (!anon) return { ok: false as const, status: 503, error: "Authentication not configured" };
  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) return { ok: false as const, status: 401, error: "Invalid or expired session" };
  return { ok: true as const, user: data.user, token };
}

export async function requireOwnedProperty(req: NextRequest | Request, propertyId: string) {
  const auth = await requireStudioUser(req);
  if (!auth.ok) return auth;
  const db = serviceClient();
  if (!db) return { ok: false as const, status: 503, error: "Server not configured" };
  // Verify the authenticated user can access this property (owner or active org member).
  const { data: property } = await db
    .from("properties")
    .select("id, owner_key, organization_id")
    .eq("id", propertyId)
    .maybeSingle();
  if (!property) return { ok: false as const, status: 404, error: "Property not found" };

  if (property.owner_key === auth.user.id) return { ok: true as const, user: auth.user, db, property };

  if (property.organization_id) {
    const { data: member } = await db
      .from("organization_members")
      .select("id")
      .eq("organization_id", property.organization_id)
      .eq("user_id", auth.user.id)
      .eq("status", "active")
      .maybeSingle();
    if (member) return { ok: true as const, user: auth.user, db, property };
  }
  return { ok: false as const, status: 403, error: "Forbidden" };
}

export function requireSuperAdminSecret(req: Request) {
  const secret = process.env.SUPER_ADMIN_SECRET;
  const provided = req.headers.get("x-super-admin-secret");
  if (!secret || !provided || !timingSafeStringEqual(secret, provided)) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }
  return { ok: true as const };
}

export function requireCronSecret(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const expected = secret ? `Bearer ${secret}` : null;
  if (!expected || !timingSafeStringEqual(auth, expected)) {
    return { ok: false as const, status: 401, error: "Unauthorized" };
  }
  return { ok: true as const };
}
