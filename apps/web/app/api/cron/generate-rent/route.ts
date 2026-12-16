import { NextResponse } from "next/server";
import { rentInvoiceFor } from "@/lib/billing";
import { requireCronSecret } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = requireCronSecret(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });

  const month = new Date().toISOString().slice(0, 7) + "-01";
  const { data: tenants, error: tErr } = await db
    .from("tenants")
    .select("id,property_id,monthly_rent,rent_due_day,status")
    .in("status", ["active", "on_notice"]);
  if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 });

  let created = 0;
  for (const t of tenants || []) {
    const { data: existing } = await db.from("payments").select("id").eq("tenant_id", t.id).eq("month", month).maybeSingle();
    if (existing) continue;
    const invoice = rentInvoiceFor(t, month);
    const { error } = await db.from("payments").insert({ ...invoice, mode: null });
    if (!error) created++;
  }

  return NextResponse.json({ ok: true, month, created, totalTenants: (tenants || []).length });
}
