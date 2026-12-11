import { useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Pressable, TextInput } from "../../components/common/EditorialControls";
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePackingList } from '../../hooks/usePackingList';
import { EDITORIAL } from '../../constants/colors';
import { FONT_FAMILY } from '../../constants/typography';
import ProgressBar from '../../components/passport/ProgressBar';

export default function PackingListScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { list, loading, error, fetchList, mutate, saving, isSignedIn } = usePackingList(tripId ?? null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const packed = list?.items.filter(item => item.checked).length ?? 0;
  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ title: 'Packing list' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" accessibilityLabel="Back to saved trips" style={styles.button} onPress={() => router.canGoBack() ? router.back() : router.replace('/trips')}><Text>← Back to saved trips</Text></Pressable>
        <Text accessibilityRole="header" style={styles.title}>{list?.title ?? 'Potli packing list'}</Text>
        {!isSignedIn && !loading ? <View><Text>Sign in to load your private packing list.</Text><Pressable accessibilityRole="button" style={styles.button} onPress={() => router.push({ pathname: '/login', params: { next: `/packing-list/${tripId}` } })}><Text>Sign in</Text></Pressable></View> : null}
        {loading ? <View accessibilityLiveRegion="polite"><ActivityIndicator color="#9A3412" /><Text>Loading your packing list…</Text></View> : null}
        {error ? <View accessibilityRole="alert"><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" style={styles.button} onPress={fetchList}><Text>Reload checklist</Text></Pressable></View> : null}
        {list ? <View>
          <Text style={styles.body}>{list.summary}</Text>
          <Text style={styles.body}>Weather advice uses saved trip context. Potli does not fetch a fresh forecast.</Text>
          {list.warnings.map((warning, index) => <Text key={index} style={styles.warning}>{warning}</Text>)}
          <View style={styles.progress}
            accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: list.items.length || 1, now: packed }}>
            <Text accessibilityLiveRegion="polite" style={styles.progressLabel}>{packed} of {list.items.length} packed{saving ? ' · Saving…' : ''}</Text>
            <ProgressBar current={packed} target={list.items.length} color={EDITORIAL.teal} />
          </View>
          {list.items.map(item => <View key={item.id} style={styles.item}>
            <Pressable {...(Platform.OS === 'web' ? { onKeyDown: (event: { key: string; repeat: boolean; preventDefault: () => void }) => {
              // RN Web handles Space for buttons but not role=checkbox.
              if (event.key === ' ') { event.preventDefault(); if (!event.repeat && !saving && !loading) void mutate({ action: 'check', itemId: item.id, checked: !item.checked }); }
            } } : {})} accessibilityRole="checkbox" aria-checked={Boolean(item.checked)} accessibilityLabel={`${item.name}, ${item.quantity}`} accessibilityState={{ checked: Boolean(item.checked), disabled: saving || loading }} disabled={saving || loading} onPress={() => void mutate({ action: 'check', itemId: item.id, checked: !item.checked })} style={styles.check}>
              <Text style={styles.body}>{item.checked ? '☑' : '☐'} {item.name} · {item.quantity}{item.essential ? ' · Essential' : ''}{item.custom ? ' · Custom' : ''}</Text>
            </Pressable>
            {item.reason ? <Text style={styles.reason}>{item.reason}</Text> : null}
          </View>)}
          <Text accessibilityRole="header" style={styles.subtitle}>Add your own item</Text>
          <TextInput accessibilityLabel="Custom packing item" placeholder="Item name" maxLength={120} value={name} onChangeText={setName} style={styles.input} />
          <TextInput accessibilityLabel="Packing quantity" maxLength={40} value={quantity} onChangeText={setQuantity} style={styles.input} />
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || loading || !name.trim() || !quantity.trim() }} disabled={saving || loading || !name.trim() || !quantity.trim()} style={styles.button} onPress={() => void mutate({ action: 'add', name: name.trim(), quantity: quantity.trim() })}><Text>Add item</Text></Pressable>
          {list.tips.map((tip, index) => <Text key={index} style={styles.body}>{tip}</Text>)}
        </View> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: EDITORIAL.paper }, content: { padding: 20, paddingBottom: 80, maxWidth: 760, width: '100%', alignSelf: 'center', gap: 16 },
  title: { fontSize: 28, fontFamily: FONT_FAMILY.displayBold, color: EDITORIAL.paper, backgroundColor: EDITORIAL.ink, borderRadius: 14, padding: 18 }, subtitle: { fontSize: 20, fontWeight: '700', marginTop: 20 },
  body: { fontSize: 17, color: '#292524', marginVertical: 8, flexShrink: 1 }, warning: { color: '#713F12', backgroundColor: '#FEF3C7', padding: 12, fontSize: 16, marginVertical: 4 },
  button: { minHeight: 48, padding: 14, backgroundColor: EDITORIAL.marigold, borderRadius: 10, marginVertical: 8, justifyContent: 'center' },
  item: { borderBottomWidth: 1, borderColor: '#D6D3D1', paddingVertical: 6 }, check: { minHeight: 48, justifyContent: 'center' }, reason: { fontSize: 15, color: '#57534E', paddingBottom: 8 },
  input: { borderWidth: 1, borderColor: '#78716C', borderRadius: 8, padding: 12, fontSize: 17, marginVertical: 8, minHeight: 48 }, error: { color: '#991B1B', fontSize: 17 },
  progress: { backgroundColor: EDITORIAL.ink, padding: 15, borderRadius: 14, gap: 10, marginVertical: 12 },
  progressLabel: { color: EDITORIAL.paper, fontSize: 15, fontFamily: FONT_FAMILY.sansBold },
});
