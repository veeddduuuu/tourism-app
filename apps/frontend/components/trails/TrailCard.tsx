import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Clock, MapPin, Navigation, ShieldCheck, Stamp } from 'lucide-react-native';
import Text from '../common/ReadableText';
import { Action } from '../common/JourneyScreen';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import {
  computeTrailDurations,
  computeTrailProgressSummary,
  formatDurationMinutes,
  inspectTrailCompleteness,
  type TrailProgressRecord,
  type TrailRoute,
} from '../../lib/trails';
import { THEME_META } from './trailThemeMeta';

interface TrailCardProps {
  trail: TrailRoute;
  record?: TrailProgressRecord | null;
  featured?: boolean;
  relaxedPace?: boolean;
  onOpen: () => void;
}

export default function TrailCard({
  trail,
  record,
  featured = false,
  relaxedPace = false,
  onOpen,
}: TrailCardProps) {
  const themeMeta = THEME_META[trail.theme];
  const ThemeIcon = themeMeta.Icon;
  const summary = computeTrailProgressSummary(trail, record);
  const durations = computeTrailDurations(trail.stops, relaxedPace);
  const completeness = inspectTrailCompleteness(trail);

  const actionLabel =
    summary.status === 'completed'
      ? 'Review completed trail'
      : summary.status === 'in_progress' || summary.status === 'has_skipped'
        ? `Resume · Stop ${(record?.activeStopIndex ?? 0) + 1} of ${summary.totalStops}`
        : 'Walk this trail';

  return (
    <View style={[styles.card, featured && styles.featuredCard]}>
      <View style={styles.topRow}>
        <View style={[styles.themePill, { backgroundColor: themeMeta.badgeBg }]}>
          <ThemeIcon size={14} color={themeMeta.accent} />
          <Text style={[styles.themeText, { color: themeMeta.accent }]}>{themeMeta.label}</Text>
        </View>
        <View style={styles.sourcePill}>
          <ShieldCheck size={14} color={G.action} />
          <Text style={styles.sourceText}>
            {trail.sources.length} {trail.sources.length === 1 ? 'source' : 'sources'}
          </Text>
        </View>
      </View>

      <Text accessibilityRole="header" style={featured ? styles.featuredTitle : styles.title}>
        {trail.title}
      </Text>
      <Text style={styles.location}>
        {trail.city}, {trail.state}
      </Text>
      <Text style={styles.subtitle}>{trail.subtitle}</Text>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <MapPin size={15} color={G.secondary} />
          <Text style={styles.metaText}>
            {summary.totalStops} stops
            {completeness.missingCoordsStops > 0
              ? ` (${completeness.mappedCoordsStops} mapped)`
              : ''}
          </Text>
        </View>
        <View style={styles.metaItem}>
          <Clock size={15} color={G.secondary} />
          <Text style={styles.metaText}>
            {formatDurationMinutes(
              relaxedPace ? durations.relaxedTotalMin : durations.totalKnownMin
            )}
            {durations.hasUnknownVisit || durations.hasUnknownTravel ? ' (partial)' : ''}
          </Text>
        </View>
        {trail.distanceKm !== null && (
          <View style={styles.metaItem}>
            <Navigation size={15} color={G.secondary} />
            <Text style={styles.metaText}>{trail.distanceKm.toFixed(1)} km</Text>
          </View>
        )}
      </View>

      {summary.status !== 'not_started' && (
        <View style={styles.progressBox}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>
              {summary.completedCount} of {summary.totalStops} visited
              {summary.skippedCount > 0 ? ` · ${summary.skippedCount} skipped` : ''}
            </Text>
            {record?.manualStamp && (
              <View style={styles.stampChip}>
                <Stamp size={13} color={G.emphasis} />
                <Text style={styles.stampText}>Manual stamp</Text>
              </View>
            )}
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${summary.percentComplete}%` }]} />
          </View>
        </View>
      )}

      <Action variant={featured ? 'primary' : 'secondary'} title={actionLabel} onPress={onOpen} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 10,
  },
  featuredCard: {
    borderColor: G.action,
    borderWidth: 1.5,
    backgroundColor: '#FFFDF8',
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  themeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: G.subtle,
  },
  sourceText: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 12,
    color: G.action,
  },
  featuredTitle: {
    ...typeStyles.headline,
    fontSize: 26,
    lineHeight: 32,
    color: G.text,
  },
  title: {
    ...typeStyles.section,
    color: G.text,
  },
  location: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.emphasis,
  },
  subtitle: {
    ...typeStyles.body,
    color: G.secondary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingTop: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    ...typeStyles.secondary,
    color: G.secondary,
  },
  progressBox: {
    gap: 6,
    paddingTop: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressLabel: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.action,
  },
  stampChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F9ECE6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stampText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 11,
    color: G.emphasis,
  },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: G.subtle,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: G.action,
  },
});
