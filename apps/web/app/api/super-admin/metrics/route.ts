import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(req: Request) {
  const secret = req.headers.get('x-super-admin-secret');
  if (!process.env.SUPER_ADMIN_SECRET || secret !== process.env.SUPER_ADMIN_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const db = createClient(url, service);
  const [props, tenants, subs, enquiries] = await Promise.all([
    db.from('properties').select('id,name,city,is_verified,created_at'),
    db.from('tenants').select('id,status'),
    db.from('subscriptions').select('id,plan_id,status,owner_key,trial_ends_at,current_period_end'),
    db.from('enquiries').select('id', { count: 'exact', head: true }),
  ]);
  const activeBeds = (tenants.data || []).filter((t: any) => t.status !== 'past').length;
  const mrr = (subs.data || []).reduce((sum: number, s: any) => sum + (s.status === 'active' ? (s.plan_id === 'pro' ? 699 : s.plan_id === 'enterprise' ? 1999 : 0) : 0), 0);
  return NextResponse.json({
    totals: { properties: (props.data || []).length, activeBeds, enquiries: enquiries.count || 0, mrr },
    properties: props.data || [],
    subscriptions: subs.data || [],
  });
}
