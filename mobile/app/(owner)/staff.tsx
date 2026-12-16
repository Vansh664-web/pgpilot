import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Modal, TextInput, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { inr, shortDate } from '../../lib/format';

type StaffMember = {
  id: string;
  property_id: string;
  name: string;
  phone: string | null;
  role: 'owner' | 'warden';
  pin: string | null;
  created_at: string;
};

export default function StaffScreen() {
  const { profile } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'warden'|'owner'>('warden');

  const load = useCallback(async () => {
    if (!profile?.property_id) return;
    const { data } = await supabase.from('staff_members').select('*').eq('property_id', profile.property_id).order('created_at');
    setStaff((data || []) as StaffMember[]);
    setLoading(false);
  }, [profile?.property_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  async function add() {
    if (!name.trim() || !profile?.property_id) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('staff_members').insert({ property_id: profile.property_id, name: name.trim(), phone: phone.trim() || null, role, pin: null });
      if (error) throw error;
      setName(''); setPhone(''); setRole('warden');
      setShowForm(false);
      await load();
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setSaving(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 12, color: '#6B7280' }}>Team & Access</Text>
            <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Staff</Text>
          </View>
          {profile?.role === 'owner' && (
            <Pressable onPress={() => setShowForm(true)} style={{ height: 40, backgroundColor: '#4F6EF7', borderRadius: 10, paddingHorizontal:    16, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>+ Add Member</Text>
            </Pressable>
          )}
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden' }}>
          {staff.map(s => (
            <View key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }}>
              <View>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{s.name}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{s.phone || 'No phone'}</Text>
              </View>
              <View style={{ paddingHorizontal:    10, paddingVertical: 4, borderRadius: 999, backgroundColor: s.role==='owner'?'#EEF2FF':'#FFFBEB' }}>
                <Text style={{ fontSize: 11, fontWeight: '500', color: s.role==='owner'?'#4338CA':'#B45309', textTransform: 'capitalize' }}>{s.role}</Text>
              </View>
            </View>
          ))}
          {staff.length === 0 && <View style={{ padding: 40, alignItems: 'center' }}><Text style={{ color: '#9CA3AF' }}>No staff members yet.</Text></View>}
        </View>

        {profile?.role === 'owner' && (
          <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center' }} onPress={() => setShowForm(false)}>
              <View style={{ width: '90%', backgroundColor: 'white', borderRadius: 20, padding: 24 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 20 }}>Add Staff Member</Text>
                <View style={{ gap: 14 }}>
                  <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Name</Text><TextInput value={name} onChangeText={setName} placeholder="Full name" style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#F9FAFB', fontSize: 15 }} /></View>
                  <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Phone</Text><TextInput value={phone} onChangeText={setPhone} placeholder="+91..." style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal: 14, backgroundColor: '#F9FAFB', fontSize: 15 }} /></View>
                  <View><Text style={{ fontSize: 12, fontWeight: '500', color: '#374151', marginBottom: 4 }}>Role</Text><View style={{ flexDirection: 'row', gap: 8 }}>{(['warden','owner'] as const).map(r => (<Pressable key={r} onPress={() => setRole(r)} style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: role===r ? '#4F6EF7' : '#D1D5DB', backgroundColor: role===r ? '#EEF2FF' : '#F9FAFB' }}><Text style={{ fontSize: 13, color: role===r ? '#3730A3' : '#374151', textTransform: 'capitalize' }}>{r}</Text></Pressable>))}</View></View>
                </View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
                  <Pressable onPress={() => { setName(''); setPhone(''); setRole('warden'); setShowForm(false); }} style={{ flex: 1, height: 48, backgroundColor: 'white', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#374151', fontWeight: '600', fontSize: 14 }}>Cancel</Text></Pressable>
                  <Pressable onPress={add} disabled={saving || !name.trim()} style={{ flex: 1, height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>{saving?'Adding...':'Add member'}</Text></Pressable>
                </View>
              </View>
            </Pressable>
          </Modal>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
