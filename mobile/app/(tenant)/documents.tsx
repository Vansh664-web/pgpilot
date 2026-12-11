import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, shortDate } from '../../lib/format';
import type { Payment, Tenant } from '../../lib/types';

export default function Documents() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id || '';
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!tenantId) return;
    const [{ data: t }, { data: p }] = await Promise.all([
      supabase.from('tenants').select('*').eq('id', tenantId).single(),
      supabase.from('payments').select('*').eq('tenant_id', tenantId).order('month', { ascending: false }),
    ]);
    setTenant(t as any); setPayments((p||[]) as any);
  }, [tenantId]);
  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function shareReceipt(p: Payment) {
    const msg = `PGPilot Rent Receipt\nTenant: ${tenant?.full_name}\nMonth: ${shortDate(p.month)}\nAmount: ${inr(Number(p.amount_paid || p.amount_due))}\nMode: ${(p.mode||'').toUpperCase()}\nReceipt: ${p.receipt_number || p.id.slice(0,8).toUpperCase()}\nStatus: ${p.status}`;
    try { await Share.share({ message: msg }); } catch (e: any) { Alert.alert('Error', e.message); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Documents</Text>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 8 }}>KYC & Agreement</Text>
          <Row label="ID proof" value={`${tenant?.aadhaar_number || '—'} (${tenant?.kyc_status || 'pending'})`} />
          <Row label="Agreement" value={tenant?.agreement_url ? 'Available' : 'Not uploaded'} />
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 8 }}>For agreement PDF download, use the web portal or ask your owner to share the link.</Text>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 8 }}>Rent receipts</Text>
          {payments.filter(p => p.status === 'paid').length === 0 ? (
            <Text style={{ color: '#6B7280', fontSize: 13 }}>No paid receipts yet.</Text>
          ) : payments.filter(p => p.status === 'paid').map(p => (
            <View key={p.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text style={{ fontWeight: '500', color: '#111827' }}>{shortDate(p.month)}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{inr(Number(p.amount_paid))} · {(p.mode||'').toUpperCase()}</Text>
              </View>
              <Pressable onPress={() => shareReceipt(p)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#F3F4F6' }}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: '#374151' }}>Share</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}><Text style={{ color: '#6B7280', fontSize: 13 }}>{label}</Text><Text style={{ color: '#111827', fontSize: 13, fontWeight: '500' }}>{value}</Text></View>;
}
