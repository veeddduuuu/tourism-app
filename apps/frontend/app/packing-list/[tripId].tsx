// imports: React, React Native components, routing, our hook, and shared types
import { useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { usePackingList } from '../../hooks/usePackingList';
import type { PackingItem } from '@aaroh/shared';

export default function PackingListScreen() {
  // reads the tripId from the URL (e.g. /packing-list/ABC123)
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  
  // connects to our hook which manages loading/success/error states
  const { list, state, error, fetchList } = usePackingList(tripId ?? null);

  // fetch the packing list automatically when the screen opens
  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // groups all packing items by their category (clothing, documents etc.)
  const grouped = list?.items.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, PackingItem[]>);

  return (
    <>
      {/* sets the screen title in the navigation bar */}
      <Stack.Screen options={{ title: list?.title ?? 'Packing List' }} />
      <ScrollView style={styles.container}>

        {/* shows a spinner while AI is generating */}
        {state === 'loading' && (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#F97316" />
            <Text style={styles.loadingText}>Potli is packing for your trip…</Text>
          </View>
        )}

        {/* shows error message and retry button if something went wrong */}
        {state === 'error' && (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={fetchList}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* shows the full packing list when data is ready */}
        {state === 'success' && list && (
          <View>
            {/* trip summary at the top */}
            <Text style={styles.summary}>{list.summary}</Text>

            {/* weather/safety warnings in a yellow box */}
            {list.warnings.length > 0 && (
              <View style={styles.warningsBox}>
                {list.warnings.map((w, i) => (
                  <Text key={i} style={styles.warningText}>⚠️ {w}</Text>
                ))}
              </View>
            )}

            {/* packing items grouped by category */}
            {Object.entries(grouped ?? {}).map(([category, items]) => (
              <View key={category} style={styles.categoryBlock}>
                <Text style={styles.categoryTitle}>{category.toUpperCase()}</Text>
                {items.map(item => (
                  <View key={item.id} style={styles.itemRow}>
                    <Text style={styles.itemName}>{item.essential ? '⭐ ' : '☐ '}{item.name}</Text>
                    <Text style={styles.itemQty}>{item.quantity}</Text>
                  </View>
                ))}
              </View>
            ))}

            {/* travel tips in a green box at the bottom */}
            {list.tips.length > 0 && (
              <View style={styles.tipsBox}>
                <Text style={styles.categoryTitle}>TIPS</Text>
                {list.tips.map((t, i) => (
                  <Text key={i} style={styles.tipText}>💡 {t}</Text>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </>
  );
}

// all the visual styles for the screen
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  loadingText: { marginTop: 16, fontSize: 16, color: '#666' },
  errorText: { fontSize: 16, color: '#e00', textAlign: 'center' },
  retryButton: { marginTop: 16, backgroundColor: '#F97316', padding: 12, borderRadius: 8 },
  retryText: { color: '#fff', fontWeight: '700' },
  summary: { fontSize: 15, color: '#444', marginBottom: 16 },
  warningsBox: { backgroundColor: '#FFF3CD', padding: 12, borderRadius: 8, marginBottom: 16 },
  warningText: { fontSize: 14, color: '#856404', marginBottom: 4 },
  categoryBlock: { marginBottom: 20 },
  categoryTitle: { fontSize: 13, fontWeight: '800', color: '#F97316', marginBottom: 8, letterSpacing: 1 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  itemName: { fontSize: 15, color: '#222', flex: 1 },
  itemQty: { fontSize: 14, color: '#888' },
  tipsBox: { backgroundColor: '#F0FDF4', padding: 12, borderRadius: 8, marginBottom: 24 },
  tipText: { fontSize: 14, color: '#166534', marginBottom: 4 },
});