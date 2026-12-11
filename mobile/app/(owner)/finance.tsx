import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Alert, TextInput, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, shortDate } from '../../lib/format';
import type { Payment, Tenant, PaymentProof, Expense } from '../../lib/types';

export default function Finance() {
  const { profile } = useAuth();
  const propertyId = profile?.property_id || '11111111-1111-1111-1111-111111111111';
  const isWarden = profile?.role === 'warden';
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [proofs, setProofs] = useState<PaymentProof[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [cat, setCat] = useState('groceries');
  const month = '2026-12-01';

  const load = useCallback(async () => {
    const [t, p, pr, e] = await Promise.all([
      supabase.from('tenants').select('*').eq('property_id', propertyId).neq('status','past'),
      supabase.from('payments').select('*').eq('property_id', propertyId).eq('month', month),
      supabase.from('payment_proofs').select('*').eq('property_id', propertyId).order('created_at', { ascending: false }),
      supabase.from('expenses').select('*').eq('property_id', propertyId).order('incurred_on', { ascending: false }).limit(20),
    ]);
    setTenants((t.data||[]) as any); setPayments((p.data||[]) as any); setProofs((pr.data||[]) as any); setExpenses((e.data||[]) as any);
  }, [propertyId]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const pending = payments.filter(p => p.status !== 'paid');
  const collected = payments.reduce((s,p)=>s+Number(p.amount_paid||0),0);
  const expenseTotal = expenses.reduce((s,e)=>s+Number(e.amount||0),0);

  async function approveProof(pr: PaymentProof) {
    await supabase.from('payment_proofs').update({ status: 'approved' }).eq('id', pr.id);
    await supabase.from('payments').upsert({
      tenant_id: pr.tenant_id, property_id: propertyId, month: pr.month,
      amount_due: Number(pr.amount), amount_paid: Number(pr.amount), status: 'paid', mode: 'upi', paid_on: '2026-12-11'
    }, { onConflict: 'tenant_id,month' });
    await load();
  }
  async function rejectProof(pr: PaymentProof) {
    await supabase.from('payment_proofs').update({ status: 'rejected' }).eq('id', pr.id);
    await load();
  }
  async function addExpense() {
    if (!amount) return;
    const { error } = await supabase.from('expenses').insert({ property_id: propertyId, category: cat, amount: Number(amount), note: note || null, incurred_on: '2026-12-11' });
    if (error) { Alert.alert('Error', error.message); return; }
    setAmount(''); setNote('');
    await load();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32 }}>
        <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Finance</Text>
        {isWarden && <Text style={{ color: '#92400E', backgroundColor: '#FFFBEB', padding: 10, borderRadius: 10, fontSize: 12 }}>Warden view: net profit and full analytics are hidden.</Text>}

        {!isWarden && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Card label="Collected" value={inr(collected)} color="#10B981" />
            <Card label="Expenses" value={inr(expenseTotal)} color="#F59E0B" />
            <Card label="Net" value={inr(collected-expenseTotal)} color="#4F6EF7" />
          </View>
        )}

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Payment proof verifications</Text>
          {proofs.filter(p=>p.status==='pending').length === 0 ? <Text style={{ color: '#6B7280', fontSize: 13 }}>No pending proofs.</Text> :
            proofs.filter(p=>p.status==='pending').map(pr => {
              const t = tenants.find(x=>x.id===pr.tenant_id);
              return (
                <View key={pr.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontWeight: '500', color: '#111827' }}>{t?.full_name || 'Tenant'}</Text>
                    <Text style={{ fontWeight: '600', color: '#111827' }}>{inr(Number(pr.amount))}</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>UTR: {pr.utr || '—'}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                    {pr.screenshot_url ? <Pressable onPress={() => Linking.openURL(pr.screenshot_url!)} style={btn('ghost')}><Text style={btnTxt('#374151')}>View screenshot</Text></Pressable> : null}
                    <Pressable onPress={() => approveProof(pr)} style={btn('solid')}><Text style={btnTxt('white')}>Approve</Text></Pressable>
                    <Pressable onPress={() => rejectProof(pr)} style={btn('ghost')}><Text style={btnTxt('#B91C1C')}>Reject</Text></Pressable>
                  </View>
                </View>
              );
            })}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Pending rent</Text>
          {pending.length === 0 ? <Text style={{ color: '#6B7280', fontSize: 13 }}>No pending dues.</Text> : pending.map(p => {
            const t = tenants.find(x=>x.id===p.tenant_id);
            const due = Math.max(Number(p.amount_due)-Number(p.amount_paid),0);
            return (
              <View key={p.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', flexDirection: 'row', justifyContent: 'space-between' }}>
                <View><Text style={{ fontWeight: '500', color: '#111827' }}>{t?.full_name || 'Tenant'}</Text><Text style={{ fontSize: 12, color: '#6B7280' }}>{p.status}</Text></View>
                <Text style={{ fontWeight: '600', color: '#B45309' }}>{inr(due)}</Text>
              </View>
            );
          })}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Add expense</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            {['groceries','milk','plumbing','electricity','wifi','other'].map(c => (
              <Pressable key={c} onPress={() => setCat(c)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: cat===c ? '#4F6EF7' : '#F3F4F6' }}>
                <Text style={{ fontSize: 12, color: cat===c?'white':'#374151', textTransform: 'capitalize' }}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={amount} onChangeText={setAmount} placeholder="Amount (₹)" keyboardType="numeric" style={input} />
          <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" style={[input, { marginTop: 8 }]} />
          <Pressable onPress={addExpense} style={{ marginTop: 10, height: 44, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600' }}>Save expense</Text>
          </Pressable>
        </View>

        {!isWarden && (
          <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 10 }}>Recent expenses</Text>
            {expenses.slice(0,8).map(e => (
              <View key={e.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', flexDirection: 'row', justifyContent: 'space-between' }}>
                <View><Text style={{ color: '#111827', textTransform: 'capitalize' }}>{e.category}</Text><Text style={{ fontSize: 12, color: '#6B7280' }}>{e.note || shortDate(e.incurred_on)}</Text></View>
                <Text style={{ fontWeight: '500' }}>{inr(Number(e.amount))}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ label, value, color }: { label: string; value: string; color: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 18, fontWeight: '700', color, marginTop: 6 }}>{value}</Text></View>;
}
const input = { height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#FAFAFA' } as const;
const btn = (kind: 'solid'|'ghost') => ({ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: kind==='solid' ? '#10B981' : '#F3F4F6' } as const);
const btnTxt = (color: string) => ({ fontSize: 12, fontWeight: '600' as const, color });
