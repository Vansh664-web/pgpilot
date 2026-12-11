import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';

export default function TenantReceipts() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { (async () => {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('payments').select('*').eq('tenant_id', profile.tenant_id).eq('status', 'paid').order('paid_at', { ascending: false });
    setRows(data || []);
  })(); }, [profile?.tenant_id]);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Receipts</Text>
      {rows.map((p) => (
        <View key={p.id} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={{ fontWeight: '600', color: '#0F172A' }}>{p.month} · {inr(Number(p.amount_paid || p.amount_due))}</Text>
          <Text style={{ color: '#475569', marginTop: 4 }}>Paid at {p.paid_at || '—'}</Text>
          <Text style={{ color: '#64748B', marginTop: 4 }}>Mode: {p.mode || '—'} {p.transaction_id ? `· Txn ${p.transaction_id}` : ''}</Text>
        </View>
      ))}
      {rows.length === 0 && <Text style={{ color: '#64748B' }}>No receipts yet.</Text>}
    </ScrollView>
  );
}
