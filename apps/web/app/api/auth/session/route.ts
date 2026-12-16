import { NextResponse } from "next/server";
import { anonServerClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "pgpilot_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * Verify a Supabase access token with Supabase Auth and store it in an
 * HttpOnly cookie. The token is never accepted without verification.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { access_token?: unknown };
  const header = req.headers.get("authorization") || "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const token = (typeof body.access_token === "string" && body.access_token.trim()) || bearer;

  if (!token) return NextResponse.json({ error: "Missing access token" }, { status: 400 });
  if (token.length > 8192) return NextResponse.json({ error: "Invalid token" }, { status: 400 });

  const anon = anonServerClient();
  if (!anon) return NextResponse.json({ error: "Authentication not configured" }, { status: 503 });

  const { data, error } = await anon.auth.getUser(token);
  if (error || !data.user) {
    return NextResponse.json({ error: "Invalid or expired session" }, { status: 401 });
  }

  const res = NextResponse.json({
    ok: true,
    user: { id: data.user.id, email: data.user.email ?? null },
  });
  res.cookies.set(COOKIE, token, cookieOptions(COOKIE_MAX_AGE));
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, "", cookieOptions(0));
  return res;
}
