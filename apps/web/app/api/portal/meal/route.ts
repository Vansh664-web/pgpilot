import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { readPortalSession } from "@/lib/server/portal-session";
import { istDateString, istHour, loadTenantRecord } from "@/lib/server/portal-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CUTOFFS: Record<"breakfast" | "lunch" | "dinner", number> = { breakfast: 9, lunch: 13, dinner: 16 };

export async function POST(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const today = istDateString();
  const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today;
  const flags = {
    breakfast: body.breakfast === true,
    lunch: body.lunch === true,
    dinner: body.dinner === true,
  };

  if (date === today) {
    const hour = istHour();
    for (const key of Object.keys(CUTOFFS) as Array<keyof typeof CUTOFFS>) {
      if (hour >= CUTOFFS[key]) {
        return NextResponse.json({ error: `${key[0].toUpperCase()}${key.slice(1)} cutoff passed (${CUTOFFS[key]}:00).` }, { status: 400 });
      }
    }
  }

  try {
    const tenant = await loadTenantRecord(db, session.tenantId);
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    const { data, error } = await db
      .from("meal_preferences")
      .upsert(
        {
          property_id: tenant.property_id,
          tenant_id: tenant.id,
          date,
          ...flags,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "tenant_id,date" }
      )
      .select("*")
      .single();
    if (error) throw error;
    return NextResponse.json({ ok: true, meal: data });
  } catch {
    return NextResponse.json({ error: "Could not update meal preference." }, { status: 500 });
  }
}
