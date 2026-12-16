import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, RefreshControl, SafeAreaView, Alert } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { shortDate } from '../../lib/format';

type Document = {
  id: string;
  tenant_id: string;
  name: string;
  file_path: string;
  mime_type: string | null;
  created_at: string;
};

export default function TenantDocuments() {
  const { profile } = useAuth();
  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.tenant_id) return;
    const { data } = await supabase.from('tenant_documents').select('*').eq('tenant_id', profile.tenant_id).order('created_at', { ascending: false });
    setDocs((data || []) as Document[]);
    setLoading(false);
  }, [profile?.tenant_id]);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <View>
          <Text style={{ fontSize: 12, color: '#6B7280' }}>Your documents</Text>
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111827', marginTop: 2 }}>Documents</Text>
        </View>

        <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 16 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827', marginBottom: 8 }}>Agreement & IDs</Text>
          <Text style={{ fontSize: 13, color: '#6B7280', marginBottom: 12 }}>Your rental agreement and KYC documents are stored securely here.</Text>
          <Pressable style={{ height: 44, backgroundColor: '#4F6EF7', borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>View agreement (PDF)</Text>
          </Pressable>
        </View>

        {docs.map(d => (
          <View key={d.id} style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: '#111827' }}>{d.name}</Text>
                <Text style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{d.mime_type || 'Document'} · {shortDate(d.created_at)}</Text>
              </View>
              <Pressable style={{ paddingHorizontal:    12, paddingVertical: 8, backgroundColor: '#EEF2FF', borderRadius: 8 }}>
                <Text style={{ color: '#4338CA', fontWeight: '500', fontSize: 12 }}>Open</Text>
              </Pressable>
            </View>
          </View>
        ))}

        {docs.length === 0 && (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 16 }}>No uploaded documents</Text>
            <Text style={{ fontSize: 13, color: '#9CA3AF', marginTop: 4 }}>Documents uploaded by management will appear here</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
