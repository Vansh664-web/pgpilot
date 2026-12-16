import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView as RN_SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr } from '../../lib/format';
import type { Property, Floor, Room } from '../../lib/types';

export default function PropertiesScreen() {
  const { profile } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyId] = useState(profile?.property_id || '');
  const [floors, setFloors] = useState<Floor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [newProperty, setNewProperty] = useState({ name: '', city: '', address: '' });

  const load = useCallback(async () => {
    const { data: props } = await supabase.from('properties').select('*').order('name');
    setProperties((props || []) as Property[]);
    const pid = propertyId || profile?.property_id || (props || [])[0]?.id || '';
    if (!propertyId && pid) setPropertyId(pid);
    if (!pid) { setLoading(false); return; }
    const [f, r] = await Promise.all([
      supabase.from('floors').select('*').eq('property_id', pid).order('sort_order'),
      supabase.from('rooms').select('*').eq('property_id', pid).order('name'),
    ]);
    setFloors((f.data || []) as Floor[]);
    setRooms((r.data || []) as Room[]);
    setLoading(false);
  }, [propertyId, profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const property = properties.find(p => p.id === propertyId);

  async function createProperty() {
    if (!newProperty.name.trim() || !newProperty.city.trim() || !newProperty.address.trim()) return;
    const { data, error } = await supabase.from('properties').insert({
      name: newProperty.name.trim(), city: newProperty.city.trim(), address: newProperty.address.trim(),
      owner_key: profile?.id || 'demo-owner'
    }).select().single();
    if (error) { Alert.alert('Error', error.message); return; }
    setNewProperty({ name: '', city: '', address: '' });
    setShowAddProperty(false);
    await load();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Owner · {profile?.full_name}</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827' }}>Properties</Text>
          </View>
          <Pressable onPress={() => setShowAddProperty(true)} style={{ height: 40, backgroundColor: '#4F6EF7', borderRadius: 10, paddingHorizontal:    16, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>+ Add Property</Text>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {properties.map(p => (
              <Pressable key={p.id} onPress={() => setPropertyId(p.id)} style={{ paddingHorizontal:    14, paddingVertical: 10, borderRadius: 12, backgroundColor: p.id === propertyId ? '#4F6EF7' : 'white', borderWidth: 1, borderColor: p.id === propertyId ? '#4F6EF7' : '#E5E7EB' }}>
                <Text style={{ color: p.id === propertyId ? 'white' : '#374151', fontSize: 13, fontWeight: '500' }}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {property && (
          <View style={{ gap: 16 }}>
            <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>{property.name}</Text>
              <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>{property.address}, {property.city}</Text>
              <Text style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>Floors: {floors.length} · Rooms: {rooms.length}</Text>
            </View>

            <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827' }}>Floors & Rooms</Text>
            {loading ? <Text style={{ color: '#6B7280' }}>Loading...</Text> : floors.map(floor => {
              const floorRooms = rooms.filter(r => r.floor_id === floor.id);
              return (
                <View key={floor.id} style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 8, textTransform: 'uppercase' }}>{floor.name}</Text>
                  <View style={{ gap: 10 }}>
                    {floorRooms.map(room => (
                      <View key={room.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <View>
                            <Text style={{ fontWeight: '600', color: '#111827' }}>{room.name}</Text>
                            <Text style={{ fontSize: 12, color: '#6B7280' }}>{room.sharing_type} · {inr(room.monthly_rent)}/bed</Text>
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#10B981' }}>{inr(room.monthly_rent)}</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {!property && properties.length === 0 && (
          <View style={{ alignItems: 'center', paddingTop: 60 }}>
            <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 16 }}>No properties yet</Text>
            <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4 }}>Add your first PG property to get started</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={showAddProperty} transparent animationType="slide" onRequestClose={() => setShowAddProperty(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' }} onPress={() => setShowAddProperty(false)}>
          <View style={{ width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 24 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 20 }}>Add New Property</Text>
            <View style={{ gap: 14 }}>
              <View>
                <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>Property name</Text>
                <TextInput value={newProperty.name} onChangeText={e => setNewProperty({...newProperty, name: e})} placeholder="e.g. Sunrise PG" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal:    14, backgroundColor: '#F9FAFB', fontSize: 15 }} />
              </View>
              <View>
                <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>City</Text>
                <TextInput value={newProperty.city} onChangeText={e => setNewProperty({...newProperty, city: e})} placeholder="e.g. Agra" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal:    14, backgroundColor: '#F9FAFB', fontSize: 15 }} />
              </View>
              <View>
                <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>Address</Text>
                <TextInput value={newProperty.address} onChangeText={e => setNewProperty({...newProperty, address: e})} placeholder="Full address" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal:    14, backgroundColor: '#F9FAFB', fontSize: 15 }} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
              <Pressable onPress={() => { setNewProperty({ name: '', city: '', address: '' }); setShowAddProperty(false); }} style={{ flex: 1, height: 48, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#374151', fontWeight: '600', fontSize: 14 }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={createProperty} style={{ flex: 1, height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>Create Property</Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
