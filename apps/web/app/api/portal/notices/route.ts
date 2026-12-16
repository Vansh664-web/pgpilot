import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { readPortalSession } from "@/lib/server/portal-session";
import { istDateString, loadTenantRecord } from "@/lib/server/portal-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const date = typeof body.preferred_move_out_date === "string" ? body.preferred_move_out_date.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return NextResponse.json({ error: "Choose a valid move-out date." }, { status: 400 });
  }
  if (date < istDateString()) {
    return NextResponse.json({ error: "Move-out date must be today or later." }, { status: 400 });
  }
  const message = typeof body.message === "string" && body.message.trim() ? body.message.trim().slice(0, 1000) : null;

  try {
    const tenant = await loadTenantRecord(db, session.tenantId);
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    const { data, error } = await db
      .from("tenant_notices")
      .insert({
        property_id: tenant.property_id,
        tenant_id: tenant.id,
        preferred_move_out_date: date,
        message,
        status: "pending",
      })
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ ok: true, notice: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit notice." }, { status: 500 });
  }
}
