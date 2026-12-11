import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export async function POST(req: Request) {
  const secret = req.headers.get('x-super-admin-secret');
  if (!process.env.SUPER_ADMIN_SECRET || secret !== process.env.SUPER_ADMIN_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { subscriptionId, days } = await req.json();
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const trialEnds = new Date(Date.now() + Number(days || 14) * 86400000).toISOString();
  const { error } = await db.from('subscriptions').update({ status: 'trialing', trial_ends_at: trialEnds }).eq('id', subscriptionId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, trial_ends_at: trialEnds });
}
