import { NextResponse } from "next/server";
import { requireSuperAdminSecret } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const auth = requireSuperAdminSecret(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({} as { propertyId?: unknown; is_verified?: unknown }));
  const propertyId = typeof body.propertyId === "string" ? body.propertyId : "";
  const isVerified = body.is_verified;
  if (!UUID_RE.test(propertyId) || typeof isVerified !== "boolean") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const { error } = await db.from("properties").update({ is_verified: isVerified }).eq("id", propertyId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
