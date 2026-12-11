import { useEffect, useState } from 'react';
import { ScrollView, Text, View, Pressable } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '../../lib/supabase';

export default function Discover() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const { data } = await supabase.from('properties').select('id,name,city,address,slug').limit(30);
    setItems(data || []);
  })(); }, []);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F8FAFC' }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 24, fontWeight: '700', color: '#0F172A' }}>Discover PGs</Text>
      {items.map((p) => (
        <Link key={p.id} href={{ pathname: '/(tenant)/property', params: { id: p.id } }} asChild>
          <Pressable style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
            <Text style={{ fontWeight: '600', color: '#0F172A' }}>{p.name}</Text>
            <Text style={{ color: '#475569', marginTop: 4 }}>{p.address || p.city}</Text>
          </Pressable>
        </Link>
      ))}
      {items.length === 0 && <Text style={{ color: '#64748B' }}>No properties found.</Text>}
    </ScrollView>
  );
}
