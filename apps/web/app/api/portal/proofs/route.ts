import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/service";
import { readPortalSession } from "@/lib/server/portal-session";
import { loadTenantRecord } from "@/lib/server/portal-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SCREENSHOT_CHARS = 2_500_000;

export async function POST(req: NextRequest) {
  const session = readPortalSession(req);
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Portal is not configured" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return NextResponse.json({ error: "Enter a valid amount." }, { status: 400 });
  }

  const monthRaw = typeof body.month === "string" && /^\d{4}-\d{2}-\d{2}/.test(body.month) ? body.month.slice(0, 10) : null;
  const month = monthRaw ? `${monthRaw.slice(0, 7)}-01` : null;
  if (!month) return NextResponse.json({ error: "Invalid payment month." }, { status: 400 });

  const utr = typeof body.utr === "string" ? body.utr.trim().slice(0, 80) : null;
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : null;

  let screenshot: string | null = null;
  if (typeof body.screenshot_url === "string" && body.screenshot_url.trim()) {
    const url = body.screenshot_url.trim();
    if (url.length > MAX_SCREENSHOT_CHARS) {
      return NextResponse.json({ error: "Screenshot is too large." }, { status: 413 });
    }
    if (!/^data:image\/(png|jpe?g|webp);base64,/.test(url) && !/^https:\/\//.test(url)) {
      return NextResponse.json({ error: "Unsupported screenshot format." }, { status: 400 });
    }
    screenshot = url;
  }

  try {
    const tenant = await loadTenantRecord(db, session.tenantId);
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    let paymentId: string | null = null;
    if (typeof body.payment_id === "string" && body.payment_id.trim()) {
      const { data: payment } = await db
        .from("payments")
        .select("id")
        .eq("id", body.payment_id.trim())
        .eq("tenant_id", tenant.id)
        .maybeSingle();
      if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 400 });
      paymentId = payment.id;
    }

    const { data, error } = await db
      .from("payment_proofs")
      .insert({
        property_id: tenant.property_id,
        tenant_id: tenant.id,
        payment_id: paymentId,
        month,
        amount,
        utr: utr || null,
        screenshot_url: screenshot,
        note: note || null,
        status: "pending",
      })
      .select("id, created_at, status")
      .single();
    if (error) throw error;
    return NextResponse.json({ ok: true, proof: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit payment proof." }, { status: 500 });
  }
}
