import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Payment } from '../../lib/types';

export default function TenantReceipts() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('payments').select('*').eq('tenant_id', profile.tenant_id).eq('status', 'paid').order('paid_at', { ascending: false });
    setRows((data || []) as Payment[]);
    setLoading(false);
  }, [profile?.tenant_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>Payment receipts</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Receipts</Text>
        </View>

        {rows.map(p => (
          <View key={p.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#111827' }}>{p.month.slice(0,7)} · {inr(Number(p.amount_paid || p.amount_due))}</Text>
              <View style={{ paddingHorizontal:    8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#ECFDF5' }}>
                <Text style={{ fontSize: 10, fontWeight: '600', color: '#047857' }}>PAID</Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>Paid at {p.paid_at ? new Date(p.paid_at).toLocaleString('en-IN') : '—'}</Text>
            <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Mode: {p.mode?.toUpperCase() || '—'} {p.transaction_id ? `· Txn ${p.transaction_id}` : ''}</Text>
            <Pressable style={{ marginTop: 12, paddingVertical: 10, backgroundColor: '#EEF2FF', borderRadius: 10, alignItems: 'center' }}>
              <Text style={{ color: '#4338CA', fontWeight: '600', fontSize: 13 }}>Download receipt (PDF)</Text>
            </Pressable>
          </View>
        ))}

        {rows.length === 0 && (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 16 }}>No receipts yet</Text>
            <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4 }}>Paid rent receipts will appear here</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
