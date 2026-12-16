import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Tenant, Payment, Expense, Bed, Room } from '../../lib/types';

export default function ReportsScreen() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'overview'|'outstanding'|'occupancy'>('overview');
  const month = '2026-12-01';

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data: t } = await supabase.from('tenants').select('*').eq('property_id', profile.property_id).neq('status', 'past');
    const { data: p } = await supabase.from('payments').select('*').eq('property_id', profile.property_id).eq('month', month);
    const { data: e } = await supabase.from('expenses').select('*').eq('property_id', profile.property_id);
    const { data: b } = await supabase.from('beds').select('*').eq('property_id', profile.property_id);
    const { data: r } = await supabase.from('rooms').select('*').eq('property_id', profile.property_id);
    setTenants((t || []) as Tenant[]);
    setPayments((p || []) as Payment[]);
    setExpenses((e || []) as Expense[]);
    setBeds((b || []) as Bed[]);
    setRooms((r || []) as Room[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const monthPayments = payments;
  const collected = monthPayments.reduce((s, p) => s + Number(p.amount_paid || 0), 0);
  const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const net = collected - expenseTotal;
  const occupancy = { total: beds.length, occupied: beds.filter(b => b.status === 'occupied').length, notice: beds.filter(b => b.status === 'notice').length, vacant: beds.filter(b => b.status === 'vacant').length, pct: beds.length ? Math.round(((beds.filter(b => b.status === 'occupied').length + beds.filter(b => b.status === 'notice').length) / beds.length) * 100) : 0 };

  const outstandingRows = tenants.map(t => {
    const p = monthPayments.find(x => x.tenant_id === t.id);
    const due = Number(p?.amount_due ?? t.monthly_rent);
    const paid = Number(p?.amount_paid ?? 0);
    const bed = beds.find(b => b.id === t.bed_id);
    const room = bed ? rooms.find(r => r.id === bed.room_id) : null;
    return { tenant: t.full_name, room: room?.name || '—', bed: bed?.label || '—', due, paid, balance: Math.max(due - paid, 0) };
  }).filter(r => r.balance > 0);
  const outstandingTotal = outstandingRows.reduce((s, r) => s + r.balance, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>December 2026</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Reports</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['overview','outstanding','occupancy'] as const).map(t => (
            <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: tab===t ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: tab===t ? '#4F6EF7' : '#E5E7EB', alignItems: 'center' }}>
              <Text style={{ color: tab===t ? 'white' : '#374151', fontSize: 12, fontWeight: '500', textTransform: 'capitalize' }}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'overview' && (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Kpi label="Revenue" value={inr(collected)} tone="#10B981" />
              <Kpi label="Expenses" value={inr(expenseTotal)} tone="#F59E0B" />
              <Kpi label="Net" value={inr(net)} tone={net >= 0 ? '#10B981' : '#EF4444'} />
            </View>

            <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 12 }}>Quick Exports</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Pressable style={{ paddingHorizontal:    14, paddingVertical: 10, backgroundColor: '#EEF2FF', borderRadius: 10 }}><Text style={{ color: '#4338CA', fontSize: 12, fontWeight: '500' }}>Export rent register (CSV)</Text></Pressable>
                <Pressable style={{ paddingHorizontal:    14, paddingVertical: 10, backgroundColor: '#EEF2FF', borderRadius: 10 }}><Text style={{ color: '#4338CA', fontSize: 12, fontWeight: '500' }}>Export expense sheet (CSV)</Text></Pressable>
                <Pressable style={{ paddingHorizontal:    14, paddingVertical: 10, backgroundColor: '#EEF2FF', borderRadius: 10 }}><Text style={{ color: '#4338CA', fontSize: 12, fontWeight: '500' }}>Export police list (CSV)</Text></Pressable>
              </View>
            </View>
          </>
        )}

        {tab === 'outstanding' && (
          <>
            <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                <View>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>Outstanding Rent</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{outstandingRows.length} tenants owe {inr(outstandingTotal)}</Text>
                </View>
                <Pressable style={{ paddingHorizontal:    14, paddingVertical: 8, backgroundColor: '#EEF2FF', borderRadius: 10 }}><Text style={{ color: '#4338CA', fontSize: 12, fontWeight: '500' }}>Export CSV</Text></Pressable>
              </View>
              <View style={{ backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}>
                {outstandingRows.map((r, i) => (
                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: i < outstandingRows.length - 1 ? 1 : 0, borderBottomColor: '#E5E7EB' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>{r.tenant}</Text>
                      <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{r.room} · {r.bed}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>Due: {inr(r.due)}</Text>
                      <Text style={{ fontSize: 12, color: '#6B7280' }}>Paid: {inr(r.paid)}</Text>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#DC2626', marginTop: 2 }}>Balance: {inr(r.balance)}</Text>
                    </View>
                  </View>
                ))}
                {outstandingRows.length === 0 && <Text style={{ color: '#047857', fontSize: 14, textAlign: 'center', paddingVertical: 20 }}>No outstanding dues. Everyone is paid up.</Text>}
              </View>
            </View>
          </>
        )}

        {tab === 'occupancy' && (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Kpi label="Total beds" value={String(occupancy.total)} tone="#4F6EF7" />
              <Kpi label="Occupied" value={String(occupancy.occupied)} tone="#10B981" />
              <Kpi label="Vacant" value={String(occupancy.vacant)} tone="#EF4444" />
              <Kpi label="Occupancy" value={occupancy.pct + '%'} tone="#4F6EF7" />
            </View>

            <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 12 }}>Bed Status</Text>
              {[
                { label: 'Occupied', count: occupancy.occupied, color: '#10B981' },
                { label: 'On notice', count: occupancy.notice, color: '#F59E0B' },
                { label: 'Vacant', count: occupancy.vacant, color: '#EF4444' },
              ].map((row) => (
                <View key={row.label} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: row.color }} />
                      <Text style={{ fontSize: 13, color: '#111827' }}>{row.label}</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: '#6B7280' }}>{row.count} of {occupancy.total}</Text>
                  </View>
                  <View style={{ height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' }}>
                    <View style={{ height: '100%', width: `${occupancy.total ? (row.count / occupancy.total) * 100 : 0}%`, backgroundColor: row.color, borderRadius: 4 }} />
                  </View>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone: string }) {
  return <View style={{ flex: 1, backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 20, fontWeight: '700', color: tone, marginTop: 6 }}>{value}</Text></View>;
}
