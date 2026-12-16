import { NextResponse } from "next/server";
import { requireStudioUser } from "@/lib/server/studio-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireStudioUser(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { amount, currency = "INR", receipt, notes } = await req.json().catch(() => ({}));
  const amt = Math.round(Number(amount));
  if (!amt || amt <= 0) return NextResponse.json({ error: "Valid amount required" }, { status: 400 });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return NextResponse.json({ error: "Razorpay not configured" }, { status: 503 });

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const resp = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${authHeader}` },
    body: JSON.stringify({
      amount: amt,
      currency: typeof currency === "string" ? currency : "INR",
      receipt: typeof receipt === "string" && receipt ? receipt.slice(0, 40) : `pgp_${Date.now()}`,
      notes: notes && typeof notes === "object" ? notes : {},
    }),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return NextResponse.json({ error: data?.error?.description || "Razorpay order error" }, { status: 502 });
  return NextResponse.json({ ok: true, order: data, keyId });
}
