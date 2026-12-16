import { NextResponse } from "next/server";
import { requireSuperAdminSecret } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = requireSuperAdminSecret(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const [events, payments] = await Promise.all([
    db.from("webhook_events").select("id,provider,event_id,event_type,created_at,processed_at").order("created_at", { ascending: false }).limit(50),
    db.from("payments").select("id,tenant_id,property_id,month,amount_due,amount_paid,status,mode,transaction_id,updated_at").order("updated_at", { ascending: false }).limit(50),
  ]);
  return NextResponse.json({ ok: true, events: events.data || [], payments: payments.data || [] });
}
