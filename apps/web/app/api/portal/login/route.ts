import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { createPortalSession, safeEqual } from "@/lib/server/portal-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Bucket = { count: number; resetAt: number };
const attempts = new Map<string, Bucket>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 12;

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0] : req.headers.get("x-real-ip") || "unknown").trim();
}

function rateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = attempts.get(key);
  if (!bucket || bucket.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    if (attempts.size > 5000) {
      for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
    }
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_ATTEMPTS;
}

export async function POST(req: NextRequest) {
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const key = clientIp(req);
  if (rateLimited(key)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  const body = (await req.json().catch(() => ({}))) as { phone?: unknown; pin?: unknown };
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const pin = typeof body.pin === "string" ? body.pin.trim() : "";
  const generic = NextResponse.json({ error: "Invalid phone number or PIN." }, { status: 401 });

  if (!phone || phone.length > 20 || !pin || pin.length > 12) return generic;

  const digits = phone.replace(/\D/g, "");
  const candidates = Array.from(new Set([phone, digits, digits.length === 10 ? `+91${digits}` : ""].filter(Boolean)));

  const { data: accounts, error } = await db
    .from("tenant_accounts")
    .select("id, tenant_id, phone, pin")
    .in("phone", candidates)
    .limit(5);
  if (error) return NextResponse.json({ error: "Login failed. Try again." }, { status: 500 });

  const match = (accounts || []).find((a: any) => typeof a.pin === "string" && safeEqual(a.pin.trim(), pin));
  if (!match) return generic;

  const cookie = createPortalSession(match.tenant_id);
  if (!cookie) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const res = NextResponse.json({ ok: true, tenant_id: match.tenant_id });
  res.cookies.set(cookie.name, cookie.value, cookie.options);
  return res;
}
