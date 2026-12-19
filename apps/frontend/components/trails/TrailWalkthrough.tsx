import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  Accessibility,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Navigation,
  RotateCcw,
  SkipForward,
  TriangleAlert,
} from 'lucide-react-native';
import Text from '../common/ReadableText';
import { Action } from '../common/JourneyScreen';
import { Pressable } from '../common/EditorialControls';
import CheckInButton from '../passport/CheckInButton';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import {
  formatDurationMinutes,
  trailStopDirectionsUrl,
  type ResolvedTrailStop,
  type TrailProgressRecord,
} from '../../lib/trails';

interface Props {
  city: string;
  stateName: string;
  stops: ResolvedTrailStop[];
  activeStopIndex: number;
  record: TrailProgressRecord | null;
  relaxedPace?: boolean;
  onSelectStop: (index: number) => void;
  onCompleteStop: (stopId: string) => void;
  onSkipStop: (stopId: string, reason?: string) => void;
  onResumeSkippedStop: (stopId: string) => void;
}

const SKIP_REASONS = ['Closed today', 'Low on time', 'Too crowded', 'Will visit later'] as const;

export default function TrailWalkthrough({
  city,
  stateName,
  stops,
  activeStopIndex,
  record,
  relaxedPace = false,
  onSelectStop,
  onCompleteStop,
  onSkipStop,
  onResumeSkippedStop,
}: Props) {
  const [skippingId, setSkippingId] = useState<string | null>(null);
  const [directionsError, setDirectionsError] = useState<string | null>(null);

  const safeIndex = Math.max(0, Math.min(stops.length - 1, activeStopIndex));
  const activeStop = stops[safeIndex];
  if (!activeStop) return null;

  const activeStatus = record?.stops[activeStop.id]?.status ?? 'pending';
  const activeSkipReason = record?.stops[activeStop.id]?.skipReason;
  const skippedList = stops.filter((s) => record?.stops[s.id]?.status === 'skipped');

  const dir = trailStopDirectionsUrl(activeStop, city);
  const openDirections = () => {
    setDirectionsError(null);
    void Linking.openURL(dir.url).catch(() => {
      setDirectionsError('Could not open maps directions on this device.');
    });
  };

  return (
    <View style={styles.container}>
      {skippedList.length > 0 && (
        <View style={styles.skippedBanner}>
          <Text style={styles.skippedTitle}>
            {skippedList.length} skipped {skippedList.length === 1 ? 'stop' : 'stops'} ready to resume
          </Text>
          <View style={styles.skippedRow}>
            {skippedList.map((s) => (
              <Action
                key={s.id}
                title={`Resume #${s.order} ${s.name}`}
                onPress={() => onResumeSkippedStop(s.id)}
              />
            ))}
          </View>
        </View>
      )}

      <View style={styles.stepStripHeader}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Ordered stops ({stops.length})
        </Text>
        <View style={styles.stepperButtons}>
          <Action
            title="Previous stop"
            disabled={safeIndex <= 0}
            onPress={() => {
              setSkippingId(null);
              onSelectStop(safeIndex - 1);
            }}
          />
          <Action
            title="Next stop"
            disabled={safeIndex >= stops.length - 1}
            onPress={() => {
              setSkippingId(null);
              onSelectStop(safeIndex + 1);
            }}
          />
        </View>
      </View>

      <View style={styles.orderTabs}>
        {stops.map((stop, idx) => {
          const st = record?.stops[stop.id]?.status ?? 'pending';
          const selected = idx === safeIndex;
          return (
            <Pressable
              key={stop.id}
              accessibilityLabel={`Stop ${stop.order}: ${stop.name}, status ${st}`}
              accessibilityState={{ selected }}
              onPress={() => {
                setSkippingId(null);
                onSelectStop(idx);
              }}
              style={[
                styles.orderPill,
                selected && styles.orderPillActive,
                st === 'completed' && !selected && styles.orderPillDone,
                st === 'skipped' && !selected && styles.orderPillSkipped,
              ]}
            >
              <Text
                style={[
                  styles.orderPillText,
                  selected && styles.orderPillTextActive,
                  st === 'completed' && !selected && { color: G.success },
                  st === 'skipped' && !selected && { color: G.emphasis },
                ]}
              >
                {stop.order}. {st === 'completed' ? '✓' : st === 'skipped' ? '↷' : '•'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.focusCard}>
        <View style={styles.focusHeader}>
          <View style={styles.orderCircle}>
            <Text style={styles.orderCircleText}>{activeStop.order}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={styles.stopTitle}>
              {activeStop.name}
            </Text>
            <Text style={styles.stopRole}>{activeStop.role}</Text>
          </View>
        </View>

        <View style={styles.badgesRow}>
          <View
            style={[
              styles.badge,
              { backgroundColor: activeStop.catalogLinked ? G.subtle : '#F3EFE6' },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: activeStop.catalogLinked ? G.action : G.secondary },
              ]}
            >
              {activeStop.catalogLinked ? 'Catalog-linked place' : 'Editorial trail stop'}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor:
                  activeStatus === 'completed'
                    ? '#E1F2E8'
                    : activeStatus === 'skipped'
                      ? '#F9ECE6'
                      : G.canvas,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color:
                    activeStatus === 'completed'
                      ? G.success
                      : activeStatus === 'skipped'
                        ? G.emphasis
                        : G.secondary,
                },
              ]}
            >
              {activeStatus === 'completed'
                ? 'Visited (manual)'
                : activeStatus === 'skipped'
                  ? `Skipped${activeSkipReason ? ` · ${activeSkipReason}` : ''}`
                  : 'Pending stop'}
            </Text>
          </View>
        </View>

        {safeIndex > 0 && (
          <View style={styles.legRow}>
            <Navigation size={15} color={G.action} />
            <Text style={styles.legText}>
              From stop {safeIndex}:{' '}
              {activeStop.travelMinutesFromPrev !== null
                ? `${activeStop.travelMinutesFromPrev} min ${activeStop.travelModeFromPrev}`
                : 'Travel duration unavailable'}
              {activeStop.distanceKmFromPrev !== null
                ? ` · ${activeStop.distanceKmFromPrev.toFixed(2)} km`
                : ''}
            </Text>
          </View>
        )}

        <Text style={styles.summary}>{activeStop.summary}</Text>

        <View style={styles.factsBox}>
          <View style={styles.factRow}>
            <Clock size={15} color={G.secondary} />
            <Text style={styles.factText}>
              Suggested visit:{' '}
              {activeStop.visitMinutes !== null
                ? `${formatDurationMinutes(
                    relaxedPace ? Math.round(activeStop.visitMinutes * 1.25) : activeStop.visitMinutes
                  )}${relaxedPace ? ' (relaxed pace)' : ''}`
                : 'Visit duration unavailable'}
            </Text>
          </View>
          <Text style={styles.factText}>
            Hours: {activeStop.timings || 'Hours unavailable — confirm locally'}
          </Text>
          <Text style={styles.factText}>
            Entry fee:{' '}
            {activeStop.entryFee === null
              ? 'Entry fee unavailable'
              : activeStop.entryFee === 0
                ? 'Free / public access'
                : `₹${activeStop.entryFee.toLocaleString('en-IN')}`}
          </Text>
          <View style={styles.factRow}>
            <Accessibility size={15} color={G.secondary} />
            <Text style={styles.factText}>
              Access:{' '}
              {activeStop.accessibilityNote || 'Accessibility details not yet verified'}
            </Text>
          </View>
          {(activeStop.lat === null || activeStop.lng === null) && (
            <View style={styles.missingCoordsNote}>
              <TriangleAlert size={15} color={G.warning} />
              <Text style={styles.missingCoordsText}>
                Exact pin coordinates unavailable for this stop — omitted from route map. Directions use area search.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.primaryActions}>
          {activeStatus === 'skipped' ? (
            <Action
              variant="primary"
              title="Resume this skipped stop"
              icon={<RotateCcw size={16} color={G.inverse} />}
              onPress={() => onResumeSkippedStop(activeStop.id)}
            />
          ) : (
            <Action
              variant="primary"
              title={
                activeStatus === 'completed'
                  ? 'Visited manually ✓'
                  : 'Mark stop visited (manual)'
              }
              disabled={activeStatus === 'completed'}
              icon={<CheckCircle2 size={16} color={G.inverse} />}
              onPress={() => {
                setSkippingId(null);
                onCompleteStop(activeStop.id);
              }}
            />
          )}

          {activeStatus !== 'skipped' && (
            <Action
              title={skippingId === activeStop.id ? 'Cancel skip' : 'Skip stop'}
              icon={<SkipForward size={16} color={G.action} />}
              onPress={() =>
                setSkippingId((curr) => (curr === activeStop.id ? null : activeStop.id))
              }
            />
          )}
        </View>

        {skippingId === activeStop.id && (
          <View style={styles.skipSheet}>
            <Text style={styles.skipPrompt}>Choose a reason or skip right away:</Text>
            <View style={styles.skipChoices}>
              {SKIP_REASONS.map((reason) => (
                <Action
                  key={reason}
                  title={reason}
                  onPress={() => {
                    setSkippingId(null);
                    onSkipStop(activeStop.id, reason);
                  }}
                />
              ))}
              <Action
                title="Skip without reason"
                onPress={() => {
                  setSkippingId(null);
                  onSkipStop(activeStop.id);
                }}
              />
            </View>
          </View>
        )}

        <View style={styles.secondaryActions}>
          <Action
            title={dir.mode === 'coordinates' ? 'Directions to stop' : 'Search area on maps'}
            onPress={openDirections}
          />
          {activeStop.catalogLinked && activeStop.catalogPlace && (
            <>
              <Action
                title="Open place details"
                onPress={() => router.push(`/destination/${activeStop.catalogPlace!.id}`)}
              />
              <Action
                title="Open Place Hub"
                icon={<Compass size={16} color={G.action} />}
                onPress={() =>
                  router.push({
                    pathname: '/place-hub',
                    params: {
                      city,
                      place: activeStop.catalogPlace!.name,
                      destination: stateName,
                    },
                  })
                }
              />
            </>
          )}
          {activeStop.linkedStory && (
            <Action
              title={activeStop.linkedStory.title}
              icon={<BookOpen size={16} color={G.action} />}
              onPress={() => router.push(activeStop.linkedStory!.route as never)}
            />
          )}
        </View>

        {directionsError && (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {directionsError}
          </Text>
        )}

        {activeStop.catalogLinked &&
          activeStop.catalogPlace &&
          activeStop.lat !== null &&
          activeStop.lng !== null && (
            <View style={styles.gpsBox}>
              <Text style={styles.gpsHeader}>
                Verified GPS check-in (separate from manual trail progress)
              </Text>
              <CheckInButton
                key={activeStop.catalogPlace.id}
                placeId={activeStop.catalogPlace.id}
                placeName={activeStop.catalogPlace.name}
              />
            </View>
          )}
      </View>

      <View style={styles.fullList}>
        <Text accessibilityRole="header" style={styles.subhead}>
          Full trail sequence
        </Text>
        {stops.map((stop, idx) => {
          const st = record?.stops[stop.id]?.status ?? 'pending';
          const isCurrent = idx === safeIndex;
          return (
            <Pressable
              key={stop.id}
              accessibilityLabel={`Jump to stop ${stop.order}: ${stop.name}`}
              onPress={() => {
                setSkippingId(null);
                onSelectStop(idx);
              }}
              style={[styles.listRow, isCurrent && styles.listRowActive]}
            >
              <View style={styles.listBadge}>
                <Text style={styles.listBadgeText}>{stop.order}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.listName}>{stop.name}</Text>
                <Text style={styles.listMeta}>
                  {stop.role} · {formatDurationMinutes(stop.visitMinutes)}
                  {st === 'completed'
                    ? ' · Visited manually'
                    : st === 'skipped'
                      ? ' · Skipped'
                      : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  skippedBanner: {
    backgroundColor: '#F9ECE6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8C5B5',
    padding: 12,
    gap: 8,
  },
  skippedTitle: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.emphasis,
  },
  skippedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stepStripHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: {
    ...typeStyles.section,
    color: G.text,
  },
  stepperButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  orderTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  orderPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderPillActive: {
    backgroundColor: G.action,
    borderColor: G.action,
  },
  orderPillDone: {
    backgroundColor: '#E1F2E8',
    borderColor: G.success,
  },
  orderPillSkipped: {
    backgroundColor: '#F9ECE6',
    borderColor: G.emphasis,
  },
  orderPillText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  orderPillTextActive: {
    color: G.inverse,
  },
  focusCard: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: G.action,
    padding: SPACING.md,
    gap: 12,
  },
  focusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  orderCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: G.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderCircleText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 16,
    color: G.inverse,
  },
  stopTitle: {
    ...typeStyles.headline,
    fontSize: 24,
    lineHeight: 30,
    color: G.text,
  },
  stopRole: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 14,
    color: G.emphasis,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
  },
  legRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: G.subtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  legText: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 13,
    color: G.action,
    flex: 1,
  },
  summary: {
    ...typeStyles.body,
    color: G.text,
  },
  factsBox: {
    backgroundColor: G.canvas,
    borderRadius: 12,
    padding: 12,
    gap: 7,
  },
  factRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  factText: {
    ...typeStyles.secondary,
    color: G.text,
    flex: 1,
  },
  missingCoordsNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FAEDD5',
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  missingCoordsText: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.warning,
    flex: 1,
  },
  primaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skipSheet: {
    backgroundColor: '#F9ECE6',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  skipPrompt: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.emphasis,
  },
  skipChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorText: {
    ...typeStyles.secondary,
    color: G.danger,
  },
  gpsBox: {
    borderTopWidth: 1,
    borderTopColor: G.line,
    paddingTop: 12,
    gap: 8,
  },
  gpsHeader: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.action,
  },
  fullList: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 8,
  },
  subhead: {
    ...typeStyles.action,
    color: G.text,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: G.canvas,
  },
  listRowActive: {
    backgroundColor: G.subtle,
    borderWidth: 1,
    borderColor: G.action,
  },
  listBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: G.surface,
    borderWidth: 1,
    borderColor: G.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listBadgeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.text,
  },
  listName: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 15,
    color: G.text,
  },
  listMeta: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.secondary,
  },
});
