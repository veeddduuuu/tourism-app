import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ShieldAlert, Stamp } from 'lucide-react-native';
import Text from '../common/ReadableText';
import { Action } from '../common/JourneyScreen';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import {
  buildManualPassportCandidate,
  computeTrailProgressSummary,
  type ResolvedTrailStop,
  type TrailProgressRecord,
  type TrailRoute,
} from '../../lib/trails';
import { saveManualVisit } from '../../lib/memoryStorage';

interface Props {
  trail: TrailRoute;
  stops: ResolvedTrailStop[];
  record: TrailProgressRecord | null;
  onClaimManualStamp: () => Promise<void>;
}

export default function TrailStampCard({
  trail,
  stops,
  record,
  onClaimManualStamp,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const summary = computeTrailProgressSummary(trail, record);
  const manualStamp = record?.manualStamp ?? null;
  const passportCandidates = stops
    .filter((stop) => record?.stops[stop.id]?.status === 'completed')
    .map((stop) => buildManualPassportCandidate(stop, trail))
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const handleClaim = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      await onClaimManualStamp();
      setStatusMessage(
        Platform.OS === 'web'
          ? 'Manual trail stamp saved on this browser. Verified GPS badges remain unchanged.'
          : 'Manual trail stamp saved on this device. Verified GPS badges remain unchanged.'
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not record manual stamp.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncCatalogManual = async () => {
    if (!passportCandidates.length) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      for (const candidate of passportCandidates) {
        await saveManualVisit(candidate);
      }
      setStatusMessage(
        `Saved ${passportCandidates.length} catalog ${
          passportCandidates.length === 1 ? 'stop' : 'stops'
        } to your manual Cultural Passport list.`
      );
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Could not save to manual Passport.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.panel}>
      <View style={styles.titleRow}>
        <Stamp size={20} color={G.emphasis} />
        <Text accessibilityRole="header" style={styles.heading}>
          Optional manual trail stamp
        </Text>
      </View>

      <View style={styles.separationNote}>
        <ShieldAlert size={16} color={G.warning} />
        <Text style={styles.separationText}>
          Manual completion is stored locally ({Platform.OS === 'web' ? 'this browser' : 'this device'}). It is separate from GPS-verified Cultural Passport visits and never unlocks verified badges.
        </Text>
      </View>

      {manualStamp ? (
        <View style={styles.ticket}>
          <Text style={styles.ticketEyebrow}>MANUAL TRAIL STAMP · SELF-REPORTED</Text>
          <Text style={styles.ticketTitle}>{manualStamp.title}</Text>
          <Text style={styles.ticketSub}>{manualStamp.subtitle}</Text>
          <Text style={styles.ticketMeta}>
            Recorded {new Date(manualStamp.recordedAt).toLocaleDateString('en-IN')} · 0 verified GPS visits counted
          </Text>
        </View>
      ) : (
        <View style={styles.pendingBox}>
          <Text style={styles.body}>
            {summary.canClaimManualStamp
              ? `Ready to record "${trail.optionalStamp.title}" (${summary.completedCount} visited${
                  summary.skippedCount > 0 ? `, ${summary.skippedCount} skipped` : ''
                }).`
              : `Visit or skip all ${summary.totalStops} stops to unlock this optional manual trail stamp (${summary.pendingCount} remaining).`}
          </Text>
          <Action
            title={`Record "${trail.optionalStamp.title}" (manual)`}
            disabled={!summary.canClaimManualStamp || busy}
            onPress={() => void handleClaim()}
          />
        </View>
      )}

      {passportCandidates.length > 0 && (
        <Action
          title={`Save ${passportCandidates.length} visited catalog ${
            passportCandidates.length === 1 ? 'stop' : 'stops'
          } to manual Passport`}
          disabled={busy}
          onPress={() => void handleSyncCatalogManual()}
        />
      )}

      <Action title="Open Cultural Passport" onPress={() => router.push('/passport')} />

      {statusMessage && (
        <Text accessibilityLiveRegion="polite" style={styles.status}>
          {statusMessage}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heading: {
    ...typeStyles.section,
    color: G.text,
  },
  separationNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FAEDD5',
    borderRadius: 12,
    padding: 12,
  },
  separationText: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.warning,
    flex: 1,
  },
  ticket: {
    backgroundColor: '#FFF8EA',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: G.emphasis,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  ticketEyebrow: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: G.emphasis,
  },
  ticketTitle: {
    ...typeStyles.headline,
    fontSize: 22,
    lineHeight: 28,
    color: G.text,
  },
  ticketSub: {
    ...typeStyles.secondary,
    color: G.secondary,
  },
  ticketMeta: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 12,
    color: G.action,
    marginTop: 4,
  },
  pendingBox: {
    gap: 10,
  },
  body: {
    ...typeStyles.body,
    color: G.text,
  },
  status: {
    ...typeStyles.secondary,
    color: G.action,
  },
});
