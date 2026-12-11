import { useEffect, useState } from 'react';
import { ScrollView, Text, View, Pressable, Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';

export default function PropertyDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [property, setProperty] = useState<any>(null);
  const [beds, setBeds] = useState<any[]>([]);
  useEffect(() => { (async () => {
    if (!id) return;
    const { data } = await supabase.from('properties').select('*').eq('id', id).maybeSingle();
    setProperty(data);
    const { data: b } = await supabase.from('beds').select('id,label,status,room_id').eq('property_id', id).limit(30);
    setBeds(b || []);
  })(); }, [id]);
  async function requestVisit() {
    if (!id) return;
    await supabase.from('enquiries').insert({ property_id: id, name: 'Mobile user', phone: '', message: 'Visit request from mobile app', source: 'mobile', status: 'new' });
    Alert.alert('Request sent', 'The owner will contact you.');
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>{property?.name || 'Property'}</Text>
      <Text style={{ color: '#475569' }}>{property?.address || property?.city}</Text>
      <Text style={{ color: '#334155' }}>{property?.public_description || ''}</Text>
      <Text style={{ fontWeight: '600', color: '#0F172A', marginTop: 8 }}>Beds</Text>
      {beds.map((b) => (
        <View key={b.id} style={{ backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={{ color: '#0F172A' }}>Bed {b.label} · {b.status}</Text>
        </View>
      ))}
      <Pressable onPress={requestVisit} style={{ backgroundColor: '#4F46E5', padding: 14, borderRadius: 12, marginTop: 8 }}>
        <Text style={{ color: '#fff', fontWeight: '600', textAlign: 'center' }}>Request visit / booking enquiry</Text>
      </Pressable>
    </ScrollView>
  );
}
