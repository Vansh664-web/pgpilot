import { NextRequest, NextResponse } from "next/server";
import { anonServerClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const details = typeof body.details === "string" ? body.details.trim().slice(0, 1000) : null;

  if (!UUID_RE.test(propertyId)) return NextResponse.json({ error: "Invalid property." }, { status: 400 });
  if (reason.length < 2 || reason.length > 120) return NextResponse.json({ error: "Choose a reason." }, { status: 400 });

  const db = anonServerClient();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { data, error } = await db.rpc("submit_public_report", {
    p_property_id: propertyId,
    p_reason: reason,
    p_details: details || null,
  });
  if (error) {
    const msg = error.message || "";
    if (msg.includes("PROPERTY_NOT_FOUND")) return NextResponse.json({ error: "Property not found." }, { status: 404 });
    return NextResponse.json({ error: "Could not submit report." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: data }, { status: 201 });
}
