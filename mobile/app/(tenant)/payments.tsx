import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Alert, Linking, TextInput, Image } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Payment, Property } from '../../lib/types';
import * as ImagePicker from 'expo-image-picker';

export default function TenantPayments() {
  const { profile } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [utr, setUtr] = useState('');
  const [amount, setAmount] = useState('');
  const [fileData, setFileData] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const month = '2026-12-01';

  const load = useCallback(async () => {
    if (!profile?.tenant_id) return;
    const { data: p } = await supabase.from('payments').select('*').eq('tenant_id', profile.tenant_id).order('month', { ascending: false });
    const { data: prop } = await supabase.from('properties').select('*').eq('id', profile.property_id).single();
    setPayments((p || []) as Payment[]);
    setProperty(prop as any);
    const due = p?.find(x => x.month === month);
    setAmount(String(due ? Math.max(Number(due.amount_due) - Number(due.amount_paid), 0) : 0));
    setLoading(false);
  }, [profile?.tenant_id, profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const due = payments.find(p => p.month === month);
  const dueAmount = Math.max(Number(due?.amount_due ?? 0) - Number(due?.amount_paid ?? 0), 0);
  const elec = Number(due?.electricity_amount ?? 0);
  const rent = Number(due?.amount_due ?? 0) - elec;

  async function submitProof() {
    if (!profile || !property) return;
    setSaving(true); setMsg(null);
    try {
      await supabase.from('payment_proofs').insert({
        property_id: property.id, tenant_id: profile.tenant_id, payment_id: due?.id || null, month,
        amount: Number(amount || dueAmount), utr: utr || null, screenshot_url: fileData, status: 'pending', note: null
      });
      setMsg("Payment proof submitted. Owner will verify it.");
      setUtr(""); setFileData(null);
      await load();
    } catch (e: any) { setMsg(e.message || "Failed to submit"); }
    finally { setSaving(false); }
  }

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo access to upload screenshot.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setFileData(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri);
  }

  const upiUrl = `upi://pay?pa=${encodeURIComponent(property?.owner_upi_id || '')}&pn=${encodeURIComponent(property?.owner_name || 'PG Owner')}&am=${dueAmount}&cu=INR`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>December 2026</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Payments</Text>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>Current month due</Text>
            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: dueAmount <= 0 ? '#ECFDF5' : '#FFFBEB' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: dueAmount <= 0 ? '#047857' : '#B45309' }}>{dueAmount <= 0 ? 'Paid' : 'Pending'}</Text>
            </View>
          </View>
          <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827', marginTop: 8 }}>{inr(dueAmount)}</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
            <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}><Text style={{ fontSize: 11, color: '#6B7280' }}>Rent</Text><Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{inr(rent > 0 ? rent : 0)}</Text></View>
            <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}><Text style={{ fontSize: 11, color: '#6B7280' }}>Electricity</Text><Text style={{ fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 4 }}>{elec > 0 ? inr(elec) : '—'}</Text></View>
          </View>
          <Pressable onPress={() => Linking.openURL(upiUrl)} style={{ marginTop: 12, height: 46, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>Pay via UPI app</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 12 }}>Upload payment screenshot</Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 12 }}>After paying, submit UTR/screenshot so the owner can verify.</Text>
          <TextInput value={utr} onChangeText={setUtr} placeholder="UTR / transaction ID (optional)" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14, marginBottom: 8 }} />
          <TextInput value={amount} onChangeText={setAmount} placeholder="Amount paid" keyboardType="numeric" style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', fontSize: 14, marginBottom: 8 }} />
          <Pressable onPress={pickImage} style={{ height: 44, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6B7280', fontSize: 14 }}>{fileData ? 'Screenshot selected ✓' : 'Choose screenshot from gallery'}</Text>
          </Pressable>
          {fileData && <Image source={{ uri: fileData }} style={{ width: '100%', height: 160, borderRadius: 10, marginBottom: 8 }} />}
          <Pressable onPress={submitProof} disabled={saving} style={{ height: 46, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{saving ? 'Submitting...' : 'Submit for verification'}</Text>
          </Pressable>
          {msg && <Text style={{ color: msg.includes('Error') ? '#DC2626' : '#047857', fontSize: 12, marginTop: 8 }}>{msg}</Text>}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginBottom: 12 }}>Payment history</Text>
          {payments.map(p => (
            <View key={p.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>{p.month.slice(0,7)}</Text>
                <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: p.status==='paid'?'#ECFDF5':'#FFFBEB' }}>
                  <Text style={{ fontSize: 10, fontWeight: '600', color: p.status==='paid'?'#047857':'#B45309' }}>{p.status}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{inr(Number(p.amount_paid))} · {p.mode?.toUpperCase() || '—'}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
