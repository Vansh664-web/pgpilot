import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';

export default function TenantRent() {
  const { profile } = useAuth();
  const [payments, setPayments] = useState<any[]>([]);
  useEffect(() => { (async () => {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('payments').select('*').eq('tenant_id', profile.tenant_id).order('month', { ascending: false });
    setPayments(data || []);
  })(); }, [profile?.tenant_id]);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Rent</Text>
      {payments.map((p) => (
        <View key={p.id} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={{ fontWeight: '600', color: '#0F172A' }}>{p.month}</Text>
          <Text style={{ color: '#475569', marginTop: 4 }}>Due {inr(Number(p.amount_due))} · Paid {inr(Number(p.amount_paid))}</Text>
          <Text style={{ marginTop: 6, color: p.status === 'paid' ? '#059669' : '#D97706', fontWeight: '600' }}>{p.status}</Text>
        </View>
      ))}
      {payments.length === 0 && <Text style={{ color: '#64748B' }}>No rent records yet.</Text>}
    </ScrollView>
  );
}
