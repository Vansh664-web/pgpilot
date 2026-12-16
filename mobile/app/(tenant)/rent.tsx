import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Payment } from '../../lib/types';

export default function TenantRent() {
  const { profile } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const month = '2026-12-01';

  const load = useCallback(async () => {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('payments').select('*').eq('tenant_id', profile.tenant_id).order('month', { ascending: false });
    setPayments((data || []) as Payment[]);
    setLoading(false);
  }, [profile?.tenant_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>Your rent history</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Rent</Text>
        </View>

        {payments.map(p => (
          <View key={p.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827' }}>{p.month.slice(0,7)}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Due by 5th of month</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: p.status==='paid'?'#ECFDF5':p.status==='partial'?'#FFFBEB':'#FEF2F2' }}>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: p.status==='paid'?'#047857':p.status==='partial'?'#B45309':'#DC2626', textTransform: 'capitalize' }}>{p.status}</Text>
                </View>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
              <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}>
                <Text style={{ fontSize: 11, color: '#6B7280' }}>Rent</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{inr(Number(p.amount_due) - Number(p.electricity_amount || 0))}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}>
                <Text style={{ fontSize: 11, color: '#6B7280' }}>Electricity</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{Number(p.electricity_amount) > 0 ? inr(Number(p.electricity_amount)) : '—'}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
              <View style={{ flex: 1, backgroundColor: '#EEF2FF', borderRadius: 12, padding: 12 }}>
                <Text style={{ fontSize: 11, color: '#4338CA' }}>Paid</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{inr(Number(p.amount_paid))}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: p.status==='paid'?'#ECFDF5':'#FEF2F2', borderRadius: 12, padding: 12 }}>
                <Text style={{ fontSize: 11, color: p.status==='paid'?'#047857':'#DC2626' }}>Balance</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: p.status==='paid'?'#047857':'#DC2626', marginTop: 4 }}>{inr(Math.max(Number(p.amount_due) - Number(p.amount_paid), 0))}</Text>
              </View>
            </View>
            {(p.paid_at || p.notes) && (
              <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E5E7EB' }}>
                {p.paid_at && <Text style={{ fontSize: 12, color: '#6B7280' }}>Paid on: {new Date(p.paid_at).toLocaleString('en-IN')}</Text>}
                {p.mode && <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Mode: {p.mode.toUpperCase()}</Text>}
                {p.transaction_id && <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Txn: {p.transaction_id}</Text>}
              </View>
            )}
          </View>
        ))}

        {payments.length === 0 && (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 16 }}>No rent records yet</Text>
            <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4 }}>Your rent history will appear here</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
