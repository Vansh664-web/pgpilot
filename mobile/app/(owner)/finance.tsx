import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Tenant, Payment, Expense } from '../../lib/types';

export default function FinanceScreen() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const month = '2026-12-01';

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data: t } = await supabase.from('tenants').select('*').eq('property_id', profile.property_id).eq('status', 'active');
    const { data: p } = await supabase.from('payments').select('*').eq('property_id', profile.property_id).eq('month', month);
    const { data: e } = await supabase.from('expenses').select('*').eq('property_id', profile.property_id);
    setTenants((t || []) as Tenant[]);
    setPayments((p || []) as Payment[]);
    setExpenses((e || []) as Expense[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const monthPayments = payments;
  const collected = monthPayments.reduce((s, p) => s + Number(p.amount_paid || 0), 0);
  const pending = monthPayments.reduce((s, p) => s + Math.max(Number(p.amount_due) - Number(p.amount_paid), 0), 0);
  const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const net = collected - expenseTotal;

  async function markPaid(t: Tenant) {
    if (!profile?.property_id) return;
    setSaving(t.id);
    try {
      const existing = monthPayments.find(p => p.tenant_id === t.id);
      const amount = Number(existing?.amount_due ?? t.monthly_rent);
      const { error } = await supabase.from('payments').upsert({
        tenant_id: t.id, property_id: profile.property_id, month,
        amount_due: amount, amount_paid: amount, status: 'paid', mode: 'cash',
        paid_at: new Date().toISOString(),
        electricity_amount: Number(existing?.electricity_amount ?? 0),
        notes: existing?.notes || 'Rent payment'
      }, { onConflict: 'tenant_id,month' });
      if (error) throw error;
      await load();
    } finally { setSaving(null); }
  }

  function sendReminder(t: Tenant) {
    const p = monthPayments.find(x => x.tenant_id === t.id);
    const due = Math.max(Number(p?.amount_due ?? t.monthly_rent) - Number(p?.amount_paid ?? 0), 0);
    const msg = encodeURIComponent(`Hi ${t.full_name}, reminder: rent due ${inr(due)} for Dec 2026. Please pay via UPI.`);
    const phone = (t.phone || '').replace(/[^\d]/g, '');
    Alert.alert('WhatsApp', `Opening WhatsApp for ${t.full_name}`);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>December 2026</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Rent & Expenses</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Kpi label="Collected" value={inr(collected)} tone="#10B981" />
          <Kpi label="Pending" value={inr(pending)} tone="#F59E0B" />
          <Kpi label="Net" value={inr(net)} tone={net >= 0 ? '#10B981' : '#EF4444'} />
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
          <View style={{ padding: 14, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: '#F9FAFB' }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>Monthly Rent Dues</Text>
          </View>
          {tenants.map(t => {
            const p = monthPayments.find(x => x.tenant_id === t.id);
            const status = p?.status || 'pending';
            const elec = Number(p?.electricity_amount ?? 0);
            const total = Number(p?.amount_due ?? t.monthly_rent);
            const rent = total - elec;
            return (
              <View key={t.id} style={{ flexDirection: 'row', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{t.full_name}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t.phone}</Text>
                  <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
                    <Text style={{ fontSize: 12, color: '#6B7280' }}>Rent: {inr(rent)}</Text>
                    <Text style={{ fontSize: 12, color: '#6B7280' }}>Elec: {elec > 0 ? inr(elec) : '—'}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#111827' }}>Total: {inr(total)}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 8 }}>
                  <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: status==='paid'?'#ECFDF5':status==='partial'?'#FFFBEB':status==='overdue'?'#FEF2F2':'#F3F4F6' }}>
                    <Text style={{ fontSize: 11, fontWeight: '500', color: status==='paid'?'#047857':status==='partial'?'#B45309':status==='overdue'?'#DC2626':'#6B7280' }}>{status}</Text>
                  </View>
                  {status !== 'paid' && (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <Pressable onPress={() => sendReminder(t)} style={{ height: 32, paddingHorizontal:    10, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontSize: 11, fontWeight: '500' }}>WhatsApp</Text></Pressable>
                      <Pressable onPress={() => markPaid(t)} disabled={saving===t.id} style={{ height: 32, paddingHorizontal:    12, backgroundColor: '#10B981', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>{saving===t.id?'...':'Mark paid'}</Text></Pressable>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
          {tenants.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No active tenants.</Text></View>}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 12 }}>Expenses</Text>
          {expenses.map(e => (
            <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
              <View>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#111827' }}>{e.category.replace('_',' ')}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{e.note || '—'} · {e.incurred_on}</Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>{inr(e.amount)}</Text>
            </View>
          ))}
          {expenses.length === 0 && <Text style={{ color: '#9CA3AF', textAlign: 'center', paddingVertical: 20 }}>No expenses recorded.</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 20, fontWeight: '700', color: tone, marginTop: 6 }}>{value}</Text></View>;
}
