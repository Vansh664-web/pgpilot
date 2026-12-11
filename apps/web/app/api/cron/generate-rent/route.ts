import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = request.headers.get('authorization');
  const secret = process.env.CRON_SECRET;
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = serviceKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const db = createClient(url, key);

  const month = new Date().toISOString().slice(0, 7) + '-01'; // current month
  const { data: tenants, error: tErr } = await db.from('tenants').select('id,property_id,monthly_rent,rent_due_day,status').in('status', ['active','on_notice']);
  if (tErr) return NextResponse.json({ error: tErr.message }, { status: 500 });

  let created = 0;
  for (const t of tenants || []) {
    const { data: existing } = await db.from('payments').select('id').eq('tenant_id', t.id).eq('month', month).maybeSingle();
    if (existing) continue;
    const { error } = await db.from('payments').insert({
      tenant_id: t.id, property_id: t.property_id, month,
      amount_due: Number(t.monthly_rent || 0), amount_paid: 0, status: 'pending', mode: null, electricity_amount: 0
    });
    if (!error) created++;
  }

  return NextResponse.json({ ok: true, month, created, totalTenants: (tenants || []).length });
}
