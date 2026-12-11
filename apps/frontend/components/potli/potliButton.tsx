// The button users tap on the itinerary screen to open their packing list
import { Text, StyleSheet, ActivityIndicator } from 'react-native';
import PressableScale from '../common/PressableScale';
import { EDITORIAL as E } from '../../constants/colors';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { saveTrip } from '../../services/endpoints/trips';

interface PotliButtonProps {
  tripId?: string | null;
  tripData?: { budget: number; duration: number; preferences: any; itinerary: any } | null;
}

export function PotliButton({ tripId, tripData }: PotliButtonProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const handlePress = async () => {
    if (tripId) {
      router.push(`/packing-list/${tripId}`);
      return;
    }
    if (!tripData) return;
    try {
      setSaving(true);
      const saved = await saveTrip(tripData);
      router.push(`/packing-list/${saved.id}`);
    } catch {
      alert('Could not save trip. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PressableScale style={styles.button} onPress={handlePress} disabled={saving || (!tripId && !tripData)}
      accessibilityLabel="Open packing list" accessibilityState={{ busy: saving }}>
      {saving ? (
        <ActivityIndicator color={E.ink} />
      ) : (
        <Text style={styles.text}>🧳 Get my packing list</Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: E.marigold,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  text: {
    color: E.ink,
    fontWeight: '700',
    fontSize: 16,
  },
});
