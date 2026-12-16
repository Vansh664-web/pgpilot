import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, shortDate, initials } from '../../lib/format';
import type { Tenant, Bed, Room, Payment } from '../../lib/types';

export default function TenantsScreen() {
  const { profile } = useAuth();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all'|'active'|'on_notice'|'past'>('all');
  const [settleFor, setSettleFor] = useState<Tenant | null>(null);
  const [moveOutDate, setMoveOutDate] = useState('2026-12-11');
  const [damage, setDamage] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const month = '2026-12-01';

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data: t } = await supabase.from('tenants').select('*').eq('property_id', profile.property_id).order('full_name');
    const { data: b } = await supabase.from('beds').select('*').eq('property_id', profile.property_id);
    const { data: r } = await supabase.from('rooms').select('*').eq('property_id', profile.property_id);
    const { data: p } = await supabase.from('payments').select('*').eq('property_id', profile.property_id).eq('month', month);
    setTenants((t || []) as Tenant[]);
    setBeds((b || []) as Bed[]);
    setRooms((r || []) as Room[]);
    setPayments((p || []) as Payment[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = tenants.filter(t => (filter==='all' || t.status===filter) && (t.full_name.toLowerCase().includes(q.toLowerCase()) || (t.phone||'').includes(q)));

  const settlePayment = filtered.find(t => t.id === settleFor?.id);
  const unpaidRent = settleFor ? Math.max(Number(settlePayment?.amount_due ?? settleFor.monthly_rent) - Number(settlePayment?.amount_paid ?? 0) - Number(settlePayment?.electricity_amount ?? 0), 0) : 0;
  const deposit = settleFor ? Number(settleFor.security_deposit || 0) : 0;
  const damageAmt = Math.max(Number(damage || 0), 0);
  const refund = Math.max(deposit - unpaidRent - damageAmt, 0);
  const shortNotice = settleFor ? (() => { if (!settleFor.notice_date) return true; const notice = new Date(settleFor.notice_date); const out = new Date(moveOutDate); const diff = (out.getTime() - notice.getTime()) / (1000*60*60*24); return diff < 30; })() : false;

  async function confirmMoveOut() {
    if (!settleFor) return;
    setSaving(true); setMsg(null);
    try {
      const { error } = await supabase.from('deposit_settlements').insert({
        tenant_id: settleFor.id, property_id: profile.property_id, bed_id: settleFor.bed_id, move_out_date: moveOutDate, notice_given: !shortNotice,
        security_deposit: deposit, unpaid_rent: unpaidRent, unpaid_electricity: 0, damage_deduction: damageAmt, refund_amount: refund, notes: notes || null
      });
      if (error) throw error;
      await supabase.from('tenants').update({ status: 'past', move_out_date: moveOutDate, bed_id: null }).eq('id', settleFor.id);
      if (settleFor.bed_id) await supabase.from('beds').update({ status: 'vacant' }).eq('id', settleFor.bed_id);
      setMsg(`${settleFor.full_name} moved out. Refund ${inr(refund)} recorded.`);
      setSettleFor(null); setDamage("0"); setNotes("");
      await load();
    } catch (e:any) { setMsg(e.message || "Move-out failed"); }
    finally { setSaving(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Manage residents</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Tenants</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={q} onChangeText={setQ} placeholder="Search name or phone" style={{ height: 44, width: 200, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, backgroundColor: 'white', fontSize: 14 }} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(['all','active','on_notice','past'] as const).map(s => (
            <Pressable key={s} onPress={() => setFilter(s)} style={{ paddingHorizontal:    14, paddingVertical: 8, borderRadius: 10, backgroundColor: filter===s ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: filter===s ? '#4F6EF7' : '#E5E7EB' }}>
              <Text style={{ color: filter===s ? 'white' : '#374151', fontSize: 12, fontWeight: '500', textTransform: 'capitalize' }}>{s==='on_notice'?'On notice':s}</Text>
            </Pressable>
          ))}
        </View>

        {msg && <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 12, padding: 12 }}><Text style={{ color: '#047857', fontSize: 13 }}>{msg}</Text></View>}

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
          {filtered.map(t => {
            const bed = beds.find(b=>b.id===t.bed_id);
            const room = bed ? rooms.find(r=>r.id===bed.room_id) : null;
            return (
              <Pressable key={t.id} onPress={() => { setSettleFor(t); setMoveOutDate(new Date().toISOString().slice(0,10)); setDamage("0"); setNotes(""); }} style={{ flexDirection: 'row', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{t.full_name}</Text>
                  <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{t.phone || '—'}</Text>
                  <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{room ? `${room.name} · ${bed?.label}` : 'Unassigned'} · {inr(t.monthly_rent)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.status==='active'?'#ECFDF5':t.status==='on_notice'?'#FFFBEB':'#F3F4F6' }}>
                    <Text style={{ fontSize: 11, fontWeight: '500', color: t.status==='active'?'#047857':t.status==='on_notice'?'#B45309':'#6B7280' }}>{t.status==='on_notice'?'On notice':t.status==='past'?'Settled':t.status}</Text>
                  </View>
                  {t.status !== 'past' && <Text style={{ fontSize: 11, color: '#4F6EF7', fontWeight: '500' }}>Move-out</Text>}
                </View>
              </Pressable>
            );
          })}
          {filtered.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No tenants found.</Text></View>}
        </View>
      </ScrollView>

      {settleFor && (
        <Modal visible animationType="slide" onRequestClose={() => setSettleFor(null)} presentationStyle="pageSheet">
          <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827' }}>Move-out settlement</Text>
                  <Text style={{ fontSize: 14, color: '#6B7280', marginTop: 2 }}>{settleFor.full_name}</Text>
                </View>
                <Pressable onPress={() => setSettleFor(null)}><Text style={{ fontSize: 16, color: '#6B7280' }}>Close</Text></Pressable>
              </View>
              {shortNotice && <View style={{ backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 12, padding: 12 }}><Text style={{ color: '#B45309', fontSize: 13 }}>Short notice: move-out is less than 30 days from notice date.</Text></View>}
              <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', gap: 12 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}><Text style={{ fontSize: 11, color: '#6B7280' }}>Move-out date</Text><TextInput value={moveOutDate} onChangeText={setMoveOutDate} style={{ marginTop: 4, height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, fontSize: 14 }} /></View>
                </View>
                <View style={{ borderTopWidth: 1, borderTopColor: '#F3F4F6', paddingTop: 12, gap: 10 }}>
                  <Row label="Security deposit held" value={inr(deposit)} />
                  <Row label="Unpaid rent (Dec)" value={inr(unpaidRent)} danger={unpaidRent>0} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 14, color: '#6B7280' }}>Damages / cleaning</Text>
                    <TextInput value={damage} onChangeText={setDamage} keyboardType="numeric" style={{ width: 100, height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal:    12, fontSize: 14, textAlign: 'right' }} />
                  </View>
                  <View style={{ borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 15, fontWeight: '600' }}>Final refundable</Text>
                    <Text style={{ fontSize: 20, fontWeight: '700', color: '#10B981' }}>{inr(refund)}</Text>
                  </View>
                </View>
                <View><Text style={{ fontSize: 11, color: '#6B7280' }}>Notes (optional)</Text><TextInput value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ marginTop: 4, height: 80, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 12, fontSize: 14 }} placeholder="Damage details, handover notes..." /></View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable onPress={() => setSettleFor(null)} style={{ flex: 1, height: 48, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontWeight: '600', fontSize: 14 }}>Cancel</Text></Pressable>
                <Pressable onPress={confirmMoveOut} disabled={saving} style={{ flex: 1, height: 48, backgroundColor: '#10B981', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{saving ? 'Settling...' : `Confirm move-out · Refund ${inr(refund)}`}</Text></Pressable>
              </View>
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 13, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 14, fontWeight: '600', color: danger ? '#DC2626' : '#111827' }}>{value}</Text></View>;
}
