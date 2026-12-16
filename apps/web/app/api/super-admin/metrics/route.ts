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

  const [props, tenants, subs, enquiries] = await Promise.all([
    db.from("properties").select("id,name,city,is_verified,created_at"),
    db.from("tenants").select("id,status"),
    db.from("subscriptions").select("id,plan_id,status,owner_key,trial_ends_at,current_period_end"),
    db.from("enquiries").select("id", { count: "exact", head: true }),
  ]);
  const activeBeds = (tenants.data || []).filter((t: { status?: string }) => t.status !== "past").length;
  const mrr = (subs.data || []).reduce((sum: number, s: { status?: string; plan_id?: string }) => (
    sum + (s.status === "active" ? (s.plan_id === "pro" ? 699 : s.plan_id === "enterprise" ? 1999 : 0) : 0)
  ), 0);
  return NextResponse.json({
    totals: { properties: (props.data || []).length, activeBeds, enquiries: enquiries.count || 0, mrr },
    properties: props.data || [],
    subscriptions: subs.data || [],
  });
}
