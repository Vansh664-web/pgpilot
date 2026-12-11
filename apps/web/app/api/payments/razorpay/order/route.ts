import { NextResponse } from 'next/server';
import crypto from 'crypto';

export async function POST(req: Request) {
  const { amount, currency = 'INR', receipt, notes } = await req.json().catch(() => ({}));
  const amt = Math.round(Number(amount));
  if (!amt || amt <= 0) return NextResponse.json({ error: 'Valid amount required' }, { status: 400 });
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return NextResponse.json({ error: 'Razorpay not configured' }, { status: 500 });

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
    body: JSON.stringify({ amount: amt, currency, receipt: receipt || `pgp_${Date.now()}`, notes: notes || {} }),
  });
  const data = await resp.json();
  if (!resp.ok) return NextResponse.json({ error: data?.error?.description || 'Razorpay order error' }, { status: 500 });
  return NextResponse.json({ ok: true, order: data, keyId });
}
