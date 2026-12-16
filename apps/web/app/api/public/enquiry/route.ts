import { NextRequest, NextResponse } from "next/server";
import { anonServerClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE_RE = /^[0-9+\-\s]{7,20}$/;

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const propertyId = typeof body.property_id === "string" ? body.property_id.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : null;
  const preferred = typeof body.preferred_visit_date === "string" && body.preferred_visit_date.trim()
    ? body.preferred_visit_date.trim().slice(0, 10)
    : null;

  if (!UUID_RE.test(propertyId)) return NextResponse.json({ error: "Invalid property." }, { status: 400 });
  if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "Enter your full name." }, { status: 400 });
  if (!PHONE_RE.test(phone)) return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  if (preferred && !/^\d{4}-\d{2}-\d{2}$/.test(preferred)) return NextResponse.json({ error: "Invalid visit date." }, { status: 400 });

  const db = anonServerClient();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { data, error } = await db.rpc("submit_public_enquiry", {
    p_property_id: propertyId,
    p_name: name,
    p_phone: phone,
    p_message: message || null,
    p_preferred_visit_date: preferred,
  });
  if (error) {
    const msg = error.message || "";
    if (msg.includes("PROPERTY_NOT_FOUND")) return NextResponse.json({ error: "Property not found." }, { status: 404 });
    return NextResponse.json({ error: "Could not send enquiry." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: data }, { status: 201 });
}
