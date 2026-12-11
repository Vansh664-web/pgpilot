import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const { paymentId, amount, notes } = await req.json().catch(() => ({}));
  if (!paymentId) return NextResponse.json({ error: 'paymentId required' }, { status: 400 });
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return NextResponse.json({ error: 'Razorpay not configured' }, { status: 500 });
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({ amount: amount ? Math.round(Number(amount) * 100) : undefined, notes: notes || {} }),
  });
  const data = await resp.json();
  if (!resp.ok) return NextResponse.json({ error: data?.error?.description || 'Refund failed' }, { status: 500 });
  return NextResponse.json({ ok: true, refund: data });
}
