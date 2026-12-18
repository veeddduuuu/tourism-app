import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { router } from 'expo-router';
import { MapPin, Stamp } from 'lucide-react-native';
import Text from '../common/ReadableText';
import { utilityStyles } from '../common/utilityStyles';
import { Platform, StyleSheet, View } from 'react-native';
import { GUIDE as G, EDITORIAL as E } from '../../constants/colors';
import { FONT_FAMILY as F } from '../../constants/typography';
import type { ManualVisit } from '../../lib/manualPassport';
import { loadManualVisits, saveManualVisit } from '../../lib/memoryStorage';
import type { Place } from '../../services/contracts';
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { openVisitMemory, VisitTicket } from './PassportAlbum';
import { formatDateTime } from './passportFormat';

function useVisits() {
  const [visits, setVisits] = useState<ManualVisit[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      setVisits(await loadManualVisits());
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Device storage is unavailable.');
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    window.addEventListener('storage', load);
    return () => window.removeEventListener('storage', load);
  }, [load]);
  const update = async (visit: Parameters<typeof saveManualVisit>[0], remove?: boolean) => {
    setBusy(true);
    try {
      setVisits(await saveManualVisit(visit, remove));
      setError('');
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update this visit.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { visits, error, load, update, busy };
}

export function ManualCheckIn({ place }: { place: Place }) {
  const s = useJourneyStyles();
  const { visits, error, update, load, busy } = useVisits();
  const [message, setMessage] = useState('');
  const saved = visits.find(visit => visit.id === place.id);

  return (
    <View style={s.panel}>
      <View style={styles.inline}><Stamp size={21} color={E.marigold} /><Text style={s.heading}>Keep this visit</Text></View>
      <Text style={s.muted}>Add a stamp to your Cultural Passport. Manual visits are saved {Platform.OS === 'web' ? 'in this browser' : 'on this device'}.</Text>
      <View style={s.row}>
        <Action variant="primary" title={saved ? 'Recorded in manual Passport' : `Mark ${place.name} visited manually`}
          disabled={busy || !!error || !!saved} onPress={async () => {
            if (await update({ id: place.id, name: place.name, region: place.stateName || 'Region not listed' })) {
              setMessage(Platform.OS === 'web' ? 'Manual visit saved on this browser.' : 'Manual visit saved on this device.');
            }
          }} />
        {saved && <Action title="Write a memory" onPress={() => openVisitMemory(saved.name, saved.recordedAt)} />}
        <Action title="Open my manual Passport" onPress={() => router.push('/passport')} />
      </View>
      {!!(error || message) && <Text accessibilityLiveRegion="polite" style={s.muted}>{error || message}</Text>}
      {!!error && <Action title="Retry reading manual Passport" onPress={load} />}
    </View>
  );
}

export default function ManualPassport() {
  const s = utilityStyles;
  const { visits, error, load, update, busy } = useVisits();
  const [removing, setRemoving] = useState<string | null>(null);
  const groups = new Map<string, ManualVisit[]>();
  for (const visit of [...visits].sort((a,b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))) {
    const group = groups.get(visit.region);
    if (group) group.push(visit);
    else groups.set(visit.region, [visit]);
  }
  const regionCount = [...groups.keys()].filter(region => region !== 'Region not listed').length;

  return (
    <View style={styles.collection}>
      <View style={[s.panel, styles.intro]}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Manual stamps</Text>
        <Text style={s.muted}>Only verified GPS check-ins earn badges. Manual stamps stay {Platform.OS === 'web' ? 'in this browser' : 'on this device'}.</Text>
        {!!visits.length && <View style={styles.totals}>
          <Text style={styles.total}>{visits.length} {visits.length === 1 ? 'place' : 'places'}</Text>
          {!!regionCount && <Text style={styles.total}>{regionCount} {regionCount === 1 ? 'region' : 'regions'}</Text>}
        </View>}
        {!visits.length && !error && <View style={styles.empty}>
          <MapPin size={28} color={G.action} />
          <Text style={s.muted}>Open a place you’ve visited and add your first stamp.</Text>
          <Action variant="primary" title="Find places to collect" onPress={() => router.push('/explore')} />
        </View>}
        {!!error && <><Text accessibilityRole="alert" style={s.muted}>{error}</Text><Action title="Retry reading manual Passport" onPress={load} /></>}
      </View>
      {!error && [...groups].map(([region, records]) => (
        <View key={region} style={styles.region}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{region}</Text>
          <View style={styles.ticketGrid}>
            {records.map(visit => <View key={visit.id} style={styles.ticketCell}>
              <VisitTicket id={visit.id} name={visit.name} detail={formatDateTime(visit.recordedAt) || 'Date unavailable'}
                status="Manual check-in" visitedAt={visit.recordedAt}>
                {removing === visit.id ? (
                  <View style={styles.confirm}>
                    <Text>Remove this stamp from your visits?</Text>
                    <Action variant="danger" title="Confirm remove manual visit" disabled={busy} onPress={async () => {
                      if (await update(visit, true)) setRemoving(null);
                    }} />
                    <Action title="Keep manual visit" onPress={() => setRemoving(null)} />
                  </View>
                ) : <Action title={`Remove manual visit to ${visit.name}`} onPress={() => setRemoving(visit.id)} />}
              </VisitTicket>
            </View>)}
          </View>
        </View>
      ))}
      {!!visits.length && <Action title="Find places to collect" onPress={() => router.push('/explore')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  collection: { gap: 17 },
  intro: { borderTopWidth: 3, borderTopColor: G.accent },
  sectionTitle: { color: G.text, fontFamily: F.displayBold, fontSize: 25 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  total: { backgroundColor: E.teal, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, color: E.ink, fontFamily: F.sansBold },
  empty: { alignItems: 'flex-start', gap: 12, paddingTop: 7 },
  region: { gap: 9 },
  ticketGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  ticketCell: { flexBasis: 295, flexGrow: 1, flexShrink: 1, minWidth: 0, maxWidth: 530 },
  confirm: { gap: 6 },
});
