import { useState } from 'react';
import { View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { useRouter } from 'expo-router';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onLogin() {
    setLoading(true); setErr(null);
    const res = await signIn(phone.trim(), password);
    setLoading(false);
    if (res.error) { setErr(res.error); return; }
    // routing handled by root layout
  }

  function fill(role: 'owner'|'warden'|'tenant') {
    if (role === 'owner') { setPhone('+919999900001'); setPassword('demo1234'); }
    if (role === 'warden') { setPhone('+919999900002'); setPassword('demo1234'); }
    if (role === 'tenant') { setPhone('+919876543210'); setPassword('demo1234'); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}>
          <View style={{ marginBottom: 28 }}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#4F6EF7', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <Text style={{ color: 'white', fontWeight: '700', fontSize: 20 }}>P</Text>
            </View>
            <Text style={{ fontSize: 28, fontWeight: '700', color: '#111827' }}>PGPilot</Text>
            <Text style={{ fontSize: 14, color: '#6B7280', marginTop: 6 }}>Sign in to manage your PG or view your stay.</Text>
          </View>

          <View style={{ gap: 14 }}>
            <View>
              <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>Phone or email</Text>
              <TextInput value={phone} onChangeText={setPhone} autoCapitalize="none" placeholder="+91 98765 43210"
                style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal:    14, backgroundColor: 'white', fontSize: 15 }} />
            </View>
            <View>
              <Text style={{ fontSize: 13, fontWeight: '500', color: '#374151', marginBottom: 6 }}>Password</Text>
              <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Password"
                style={{ height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, paddingHorizontal:    14, backgroundColor: 'white', fontSize: 15 }} />
            </View>
            {err ? <Text style={{ color: '#DC2626', fontSize: 13 }}>{err}</Text> : null}
            <Pressable onPress={onLogin} disabled={loading} style={{ height: 48, backgroundColor: '#4F6EF7', borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: loading ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontWeight: '600', fontSize: 15 }}>{loading ? 'Signing in...' : 'Sign in'}</Text>
            </Pressable>
          </View>

          <View style={{ marginTop: 24, padding: 14, backgroundColor: '#EEF2FF', borderRadius: 14 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#3730A3', marginBottom: 8 }}>Demo accounts (tap to fill)</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {(['owner','warden','tenant'] as const).map(r => (
                <Pressable key={r} onPress={() => fill(r)} style={{ paddingHorizontal:    12, paddingVertical: 8, backgroundColor: 'white', borderRadius: 10, borderWidth: 1, borderColor: '#C7D2FE' }}>
                  <Text style={{ fontSize: 12, color: '#4338CA', fontWeight: '500', textTransform: 'capitalize' }}>{r}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
