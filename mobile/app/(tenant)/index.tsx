import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, Pressable, Alert, Linking, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, initials } from '../../lib/format';
import type { Tenant, Property, Payment, MealPreference } from '../../lib/types';

export default function MyStay() {
  const { profile, signOut } = useAuth();
  const tenantId = profile?.tenant_id || '';
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [property, setProperty] = useState<Property | null>(null);
  const [roomBed, setRoomBed] = useState<string>('—');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [meal, setMeal] = useState<MealPreference | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const month = '2026-12-01';
  const today = new Date().toISOString().slice(0,10);

  const load = useCallback(async () => {
    if (!tenantId) return;
    const { data: t } = await supabase.from('tenants').select('*').eq('id', tenantId).single();
    const ten = t as Tenant;
    setTenant(ten);
    if (ten?.property_id) {
      const { data: prop } = await supabase.from('properties').select('*').eq('id', ten.property_id).single();
      setProperty(prop as any);
    }
    if (ten?.bed_id) {
      const { data: bed } = await supabase.from('beds').select('*').eq('id', ten.bed_id).maybeSingle();
      if (bed) {
        const { data: room } = await supabase.from('rooms').select('*').eq('id', bed.room_id).maybeSingle();
        setRoomBed(`${room?.name || 'Room'} / ${bed.label}`);
      }
    }
    const { data: pay } = await supabase.from('payments').select('*').eq('tenant_id', tenantId).eq('month', month).maybeSingle();
    setPayment(pay as any);
    const { data: m } = await supabase.from('meal_preferences').select('*').eq('tenant_id', tenantId).eq('date', today).maybeSingle();
    setMeal(m as any);
  }, [tenantId]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const due = Math.max(Number(payment?.amount_due ?? tenant?.monthly_rent ?? 0) - Number(payment?.amount_paid ?? 0), 0);
  const elec = Number(payment?.electricity_amount ?? 0);
  const rent = Number(payment?.amount_due ?? tenant?.monthly_rent ?? 0) - elec;

  async function toggleMeal(key: 'breakfast'|'lunch'|'dinner') {
    if (!tenant) return;
    const hour = new Date().getHours();
    const cutoff = key === 'breakfast' ? 9 : key === 'lunch' ? 13 : 16;
    if (hour >= cutoff) { Alert.alert('Cut-off passed', `${key} can be changed before ${cutoff}:00.`); return; }
    const next = { property_id: tenant.property_id, tenant_id: tenant.id, date: today, breakfast: meal?.breakfast ?? true, lunch: meal?.lunch ?? true, dinner: meal?.dinner ?? true, [key]: !(meal?.[key] ?? true), updated_at: new Date().toISOString() } as any;
    const { data, error } = await supabase.from('meal_preferences').upsert(next, { onConflict: 'tenant_id,date' }).select().single();
    if (error) { Alert.alert('Error', error.message); return; }
    setMeal(data as any);
  }

  async function uploadProof() {
    if (!tenant) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo access to upload screenshot.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: true });
    if (result.canceled || !result.assets[0]) return;
    setUploading(true);
    try {
      const asset = result.assets[0];
      const dataUrl = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
      const { error } = await supabase.from('payment_proofs').insert({
        property_id: tenant.property_id, tenant_id: tenant.id, month, amount: due || tenant.monthly_rent,
        utr: null, screenshot_url: dataUrl, status: 'pending', note: null
      });
      if (error) throw error;
      Alert.alert('Submitted', 'Payment screenshot sent for owner verification.');
    } catch (e: any) { Alert.alert('Upload failed', e.message); }
    finally { setUploading(false); }
  }

  const upiUrl = `upi://pay?pa=${encodeURIComponent(property?.owner_upi_id || '')}&pn=${encodeURIComponent(property?.owner_name || 'PG Owner')}&am=${due}&cu=INR&tn=${encodeURIComponent('PG rent Dec 2026')}`;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['left','right']}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Welcome back</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>{tenant?.full_name || 'Tenant'}</Text>
          </View>
          <Pressable onPress={signOut}><Text style={{ color: '#6B7280' }}>Sign out</Text></Pressable>
        </View>

        <View style={{ backgroundColor: '#4F6EF7', borderRadius: 22, padding: 18 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={{ color: '#DBE4FF', fontSize: 12 }}>Digital PG ID</Text>
              <Text style={{ color: 'white', fontSize: 20, fontWeight: '700', marginTop: 6 }}>{property?.name || 'PGPilot'}</Text>
              <Text style={{ color: '#E0E7FF', fontSize: 13, marginTop: 4 }}>{roomBed}</Text>
            </View>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>{initials(tenant?.full_name || 'T')}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 18, gap: 10 }}>
            <Badge label={tenant?.kyc_status === 'verified' ? 'KYC verified' : 'KYC pending'} />
            <Badge label={tenant?.status === 'active' ? 'Active resident' : tenant?.status || '—'} />
          </View>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>Current month due</Text>
            <Text style={{ fontSize: 12, color: due <= 0 ? '#059669' : '#B45309', fontWeight: '600' }}>{due <= 0 ? 'Paid' : 'Pending'}</Text>
          </View>
          <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827', marginTop: 8 }}>{inr(due)}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Mini label="Rent" value={inr(rent)} />
            <Mini label="Electricity" value={elec ? inr(elec) : '—'} />
          </View>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 10 }}>Due by 5 Dec 2026 · UPI: {property?.owner_upi_id || 'owner'}</Text>
          <Pressable onPress={() => Linking.openURL(upiUrl)} style={{ marginTop: 14, height: 46, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600' }}>Pay via UPI app</Text>
          </Pressable>
          <Pressable onPress={uploadProof} disabled={uploading} style={{ marginTop: 10, height: 46, backgroundColor: 'white', borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D1D5DB' }}>
            <Text style={{ color: '#374151', fontWeight: '600' }}>{uploading ? 'Uploading...' : 'Upload payment screenshot'}</Text>
          </Pressable>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>Today's meals</Text>
          <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 4, marginBottom: 12 }}>Change before cutoff (B 9:00, L 13:00, D 16:00).</Text>
          {(['breakfast','lunch','dinner'] as const).map(k => {
            const on = meal?.[k] ?? true;
            return (
              <Pressable key={k} onPress={() => toggleMeal(k)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
                <Text style={{ fontSize: 14, color: '#111827', textTransform: 'capitalize' }}>{k}</Text>
                <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: on ? '#ECFDF5' : '#FEF2F2' }}>
                  <Text style={{ fontSize: 12, fontWeight: '500', color: on ? '#047857' : '#B91C1C' }}>{on ? 'Eating today' : 'Skipping'}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Badge({ label }: { label: string }) {
  return <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}><Text style={{ color: 'white', fontSize: 11, fontWeight: '500' }}>{label}</Text></View>;
}
function Mini({ label, value }: { label: string; value: string }) {
  return <View style={{ flex: 1, backgroundColor: '#F9FAFB', borderRadius: 12, padding: 12 }}><Text style={{ fontSize: 11, color: '#6B7280' }}>{label}</Text><Text style={{ fontSize: 15, fontWeight: '600', color: '#111827', marginTop: 4 }}>{value}</Text></View>;
}
