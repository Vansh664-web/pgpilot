import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { readPortalSession } from "@/lib/server/portal-session";
import { loadTenantRecord } from "@/lib/server/portal-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATEGORIES = ["Wi-Fi", "Plumbing", "Electrical", "Housekeeping", "Food", "Other"];

export async function POST(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 3 || title.length > 140) {
    return NextResponse.json({ error: "Describe the issue in 3 to 140 characters." }, { status: 400 });
  }
  const category = typeof body.category === "string" && CATEGORIES.includes(body.category) ? body.category : "Other";
  const notes = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim().slice(0, 1000) : null;

  try {
    const tenant = await loadTenantRecord(db, session.tenantId);
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    const { data, error } = await db
      .from("maintenance_tickets")
      .insert({
        property_id: tenant.property_id,
        tenant_id: tenant.id,
        bed_id: tenant.bed_id,
        title,
        category,
        status: "open",
        priority: "medium",
        notes,
      })
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ ok: true, ticket: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit complaint." }, { status: 500 });
  }
}
