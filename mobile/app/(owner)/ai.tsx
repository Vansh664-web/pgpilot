import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, SafeAreaView, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; tools?: string[]; timestamp: string };

const suggestions = [
  "How much rent did we collect this month?",
  "What is our current occupancy?",
  "Which tenants haven't paid?",
  "Show me pending complaints",
  "What are this month's expenses?",
  "Who is checking out in 30 days?",
];

export default function AiAssistantScreen() {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendMessage() {
    if (!input.trim() || !profile?.property_id) return;
    const userMsg = { id: Date.now().toString(), role: 'user' as const, content: input, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    const prompt = input;
    setInput('');
    setLoading(true);

    try {
      // Simple AI logic based on keywords
      let response = "I can help you with your PG business. Try asking about rent collection, occupancy, expenses, complaints, or upcoming check-outs.";
      const lower = prompt.toLowerCase();

      if (lower.includes('rent') && lower.includes('collect')) {
        const { data: p } = await supabase.from('payments').select('*').eq('property_id', profile.property_id).eq('month', '2026-12-01');
        const collected = (p || []).reduce((s: number, x: any) => s + Number(x.amount_paid || 0), 0);
        const pending = (p || []).reduce((s: number, x: any) => s + Math.max(Number(x.amount_due) - Number(x.amount_paid), 0), 0);
        response = `This month we collected ₹${collected.toLocaleString()} in rent. ₹${pending.toLocaleString()} is still pending from ${(p || []).filter((x: any) => x.status !== 'paid').length} tenants.`;
      } else if (lower.includes('occupancy')) {
        const { data: b } = await supabase.from('beds').select('*').eq('property_id', profile.property_id);
        const total = (b || []).length;
        const occupied = (b || []).filter((x: any) => x.status === 'occupied').length;
        const pct = total ? Math.round((occupied / total) * 100) : 0;
        response = `Current occupancy: ${occupied}/${total} beds (${pct}%). ${total - occupied} beds are available.`;
      } else if (lower.includes('expense')) {
        const { data: e } = await supabase.from('expenses').select('*').eq('property_id', profile.property_id);
        const total = (e || []).reduce((s: number, x: any) => s + Number(x.amount || 0), 0);
        response = `Total expenses this month: ₹${total.toLocaleString()} across ${(e || []).length} entries.`;
      } else if (lower.includes('complaint')) {
        const { data: c } = await supabase.from('maintenance_tickets').select('*').eq('property_id', profile.property_id).neq('status', 'resolved');
        response = `${(c || []).length} open complaints. Categories: ${[...new Set((c || []).map((x: any) => x.category))].join(', ') || 'None'}.`;
      } else if (lower.includes('check') && lower.includes('out')) {
        const { data: t } = await supabase.from('tenants').select('*').eq('property_id', profile.property_id).eq('status', 'on_notice');
        response = `${(t || []).length} tenants on notice period. ${(t || []).map((x: any) => x.full_name).join(', ') || 'None'}.`;
      }

      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: 'assistant', content: response, tools: ['query_payments', 'query_beds', 'query_expenses'], timestamp: new Date().toISOString() }]);
    } catch (e: any) {
      setMessages(prev => [...prev, { id: (Date.now()+1).toString(), role: 'assistant', content: 'Sorry, I encountered an error. Please try again.', timestamp: new Date().toISOString() }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <View style={{ flex: 1, flexDirection: 'column' }}>
          <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: '#E5E7EB', backgroundColor: 'white' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#4F6EF7', fontWeight: '700', fontSize: 14 }}>✨</Text>
              </View>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#111827' }}>AI Assistant</Text>
                <Text style={{ fontSize: 12, color: '#6B7280' }}>Org-scoped · Read-only</Text>
              </View>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
            {messages.length === 0 ? (
              <View style={{ gap: 12 }}>
                <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 8 }}>Ask about your PG business</Text>
                  <Text style={{ fontSize: 13, color: '#6B7280', marginBottom: 16 }}>Revenue, pending rent, occupancy, expenses, complaints, check-outs — answered from live records.</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {suggestions.map((s, i) => (
                      <Pressable key={i} onPress={() => { setInput(s); sendMessage(); }} style={{ paddingHorizontal:    12, paddingVertical: 8, backgroundColor: '#EEF2FF', borderRadius: 20, borderWidth: 1, borderColor: '#C7D2FE' }}>
                        <Text style={{ color: '#4338CA', fontSize: 12 }}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>
            ) : (
              messages.map((m, i) => (
                <View key={m.id} style={{ flexDirection: 'row', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 8 }}>
                  {m.role === 'assistant' && <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}><Text style={{ fontSize: 14 }}>✨</Text></View>}
                  <View style={{ maxWidth: '80%', backgroundColor: m.role === 'user' ? '#4F6EF7' : 'white', borderRadius: 16, padding: 12, borderWidth: m.role === 'assistant' ? 1 : 0, borderColor: '#E5E7EB' }}>
                    <Text style={{ color: m.role === 'user' ? 'white' : '#111827', fontSize: 14, lineHeight: 20 }}>{m.content}</Text>
                    {m.tools && m.tools.length > 0 && (
                      <View style={{ flexDirection: 'row', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
                        {m.tools.map((t, i) => <View key={i} style={{ paddingHorizontal:    6, paddingVertical: 2, backgroundColor: '#ECFDF5', borderRadius: 999 }}><Text style={{ fontSize: 9, color: '#047857', fontWeight: '500' }}>{t}</Text></View>)}
                      </View>
                    )}
                    <Text style={{ color: m.role === 'user' ? 'rgba(255,255,255,0.6)' : '#9CA3AF', fontSize: 10, marginTop: 6 }}>{new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })}</Text>
                  </View>
                  {m.role === 'user' && <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#4F6EF7', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}><Text style={{ color: 'white', fontWeight: '700', fontSize: 12 }}>{profile?.full_name?.charAt(0) || 'U'}</Text></View>}
                </View>
              ))
            )}
            {loading && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}><Text style={{ fontSize: 14 }}>✨</Text></View>
                <View style={{ backgroundColor: 'white', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#E5E7EB' }}>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4F6EF7', marginTop: 4 }} />
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4F6EF7', marginTop: 4 }} />
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#4F6EF7', marginTop: 4 }} />
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          <View style={{ padding: 16, backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#E5E7EB' }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={sendMessage}
                placeholder="Ask about revenue or occupancy…"
                style={{ flex: 1, height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 24, paddingHorizontal:    16, fontSize: 14 }}
              />
              <Pressable onPress={sendMessage} disabled={loading || !input.trim()} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#4F6EF7', alignItems: 'center', justifyContent: 'center', opacity: loading || !input.trim() ? 0.5 : 1 }}>
                <Text style={{ color: 'white', fontSize: 20 }}>➤</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
