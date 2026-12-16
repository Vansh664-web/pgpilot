import { NextResponse } from "next/server";
import { requireSuperAdminSecret } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const auth = requireSuperAdminSecret(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({} as { subscriptionId?: unknown; days?: unknown }));
  const subscriptionId = typeof body.subscriptionId === "string" ? body.subscriptionId : "";
  const days = Math.min(365, Math.max(1, Number(body.days || 14)));
  if (!UUID_RE.test(subscriptionId)) return NextResponse.json({ error: "Invalid subscriptionId" }, { status: 400 });

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });
  const trialEnds = new Date(Date.now() + days * 86400000).toISOString();
  const { error } = await db.from("subscriptions").update({ status: "trialing", trial_ends_at: trialEnds }).eq("id", subscriptionId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, trial_ends_at: trialEnds });
}
