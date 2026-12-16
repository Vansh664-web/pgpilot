import { NextResponse } from "next/server";
import { requireStudioUser } from "@/lib/server/studio-auth";
import { serviceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONTH_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(req: Request) {
  const auth = await requireStudioUser(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const tenantId = typeof body.tenantId === "string" ? body.tenantId : "";
  const propertyId = typeof body.propertyId === "string" ? body.propertyId : "";
  const month = typeof body.month === "string" ? body.month : "";
  const amount = Number(body.amount);
  if (!UUID_RE.test(tenantId) || !UUID_RE.test(propertyId) || !MONTH_RE.test(month) || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const db = serviceClient();
  if (!db) return NextResponse.json({ error: "Server not configured" }, { status: 503 });

  // Verify caller can access property and tenant belongs to it.
  const { data: property } = await db.from("properties").select("id, owner_key, organization_id").eq("id", propertyId).maybeSingle();
  if (!property) return NextResponse.json({ error: "Property not found" }, { status: 404 });

  let allowed = property.owner_key === auth.user.id;
  if (!allowed && property.organization_id) {
    const { data: member } = await db.from("organization_members").select("id")
      .eq("organization_id", property.organization_id).eq("user_id", auth.user.id).eq("status", "active").maybeSingle();
    allowed = Boolean(member);
  }
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data: tenant } = await db.from("tenants").select("id, property_id, full_name, phone").eq("id", tenantId).maybeSingle();
  if (!tenant || tenant.property_id !== propertyId) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

  // Use property owner's payment settings (the owner who receives rent).
  const settingsOwner = property.owner_key || auth.user.id;
  const { data: settings } = await db.from("owner_payment_settings").select("*").eq("owner_key", settingsOwner).maybeSingle();
  const keyId = settings?.razorpay_key_id || process.env.RAZORPAY_KEY_ID;
  const keySecret = settings?.razorpay_key_secret || process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json({ error: "Razorpay keys not connected. Add them in Settings > Payment gateway." }, { status: 400 });
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const resp = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${authHeader}` },
    body: JSON.stringify({
      amount: Math.round(amount * 100),
      currency: "INR",
      description: `PG rent ${month}`,
      customer: {
        name: tenant.full_name || "Tenant",
        contact: (tenant.phone || "").replace(/\D/g, "").slice(-10) || undefined,
      },
      notify: { sms: true, whatsapp: true },
      notes: { type: "rent_payment", tenant_id: tenantId, property_id: propertyId, month, owner_key: settingsOwner },
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return NextResponse.json({ error: data?.error?.description || "Razorpay error" }, { status: 502 });
  return NextResponse.json({ ok: true, url: data.short_url, id: data.id });
}
