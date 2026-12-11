import { useState } from 'react';
import { ScrollView, Text, TextInput, Pressable, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';

export default function Booking() {
  const [propertyId, setPropertyId] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  async function submit() {
    if (!propertyId || !name || !phone) return Alert.alert('Missing info', 'Fill property ID, name and phone.');
    const { error } = await supabase.from('enquiries').insert({ property_id: propertyId, name, phone, message: 'Booking request from mobile app', source: 'mobile-booking', status: 'new' });
    if (error) Alert.alert('Error', error.message);
    else Alert.alert('Sent', 'Booking request sent.');
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Booking request</Text>
      <TextInput value={propertyId} onChangeText={setPropertyId} placeholder="Property ID" style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, backgroundColor: '#fff' }} />
      <TextInput value={name} onChangeText={setName} placeholder="Full name" style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, backgroundColor: '#fff' }} />
      <TextInput value={phone} onChangeText={setPhone} placeholder="Phone" style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, backgroundColor: '#fff' }} />
      <Pressable onPress={submit} style={{ backgroundColor: '#4F46E5', padding: 14, borderRadius: 12 }}><Text style={{ color: '#fff', fontWeight: '600', textAlign: 'center' }}>Send request</Text></Pressable>
    </ScrollView>
  );
}
