import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Accessibility,
  BookOpen,
  Briefcase,
  Clock,
  Navigation,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react-native';
import JourneyScreen, { Action, guideStyles as s } from '../../components/common/JourneyScreen';
import Text from '../../components/common/ReadableText';
import { TripMap } from '../../components/trip/TripMap';
import TrailDataInspector from '../../components/trails/TrailDataInspector';
import TrailStampCard from '../../components/trails/TrailStampCard';
import TrailWalkthrough from '../../components/trails/TrailWalkthrough';
import { THEME_META } from '../../components/trails/trailThemeMeta';
import { getTrailById } from '../../constants/trailsCatalog';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import { useApiQuery } from '../../hooks/useApiQuery';
import { getPlaces } from '../../services/endpoints/places';
import { useAppStore } from '../../stores/appStore';
import { useSuvidha } from '../../stores/suvidhaStore';
import {
  buildTrailMapMarkers,
  buildTrailTripDraft,
  claimManualTrailStamp,
  completeTrailStop,
  computeTrailDurations,
  computeTrailProgressSummary,
  enrichTrailWithCatalogPlaces,
  formatDurationMinutes,
  resetTrailProgress,
  resumeSkippedStop,
  setActiveStopIndex,
  skipTrailStop,
  startOrResumeTrail,
  type TrailsProgressMap,
} from '../../lib/trails';
import { loadTrailsProgress, persistTrailsProgress } from '../../lib/trailsStorage';

export default function TrailDetailScreen() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const trailId = Array.isArray(id) ? id[0] : id ?? '';
  const trail = getTrailById(trailId);

  const { relaxedPace } = useSuvidha();
  const activePlan = useAppStore((state) => state.activePlan);
  const tripPrefs = useAppStore((state) => state.tripPrefs);
  const setDestinationState = useAppStore((state) => state.setDestinationState);
  const setPlannerDraft = useAppStore((state) => state.setPlannerDraft);

  const [progressMap, setProgressMap] = useState<TrailsProgressMap>({});
  const [storageError, setStorageError] = useState<string | null>(null);
  const [tripNotice, setTripNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const catalogQuery = useApiQuery(
    (signal) =>
      trail
        ? getPlaces({ city: trail.city, limit: 40 }, signal).then((res) => res.items)
        : Promise.resolve([]),
    [trail?.city]
  );

  const reloadStorage = useCallback(async () => {
    try {
      const loaded = await loadTrailsProgress();
      setProgressMap(loaded);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Saved trail progress could not be read.'
      );
    }
  }, []);

  useEffect(() => {
    void reloadStorage();
  }, [reloadStorage]);

  const enriched = useMemo(() => {
    if (!trail) return null;
    return enrichTrailWithCatalogPlaces(
      trail,
      catalogQuery.loading || catalogQuery.error ? null : catalogQuery.data ?? null
    );
  }, [trail, catalogQuery.loading, catalogQuery.error, catalogQuery.data]);

  if (!trail || !enriched) {
    return (
      <JourneyScreen light parent="/trails" title={t("screenTrailUnavailable")}>
        <View style={styles.card}>
          <Text style={s.heading}>{t("screenWeCouldnTFindThatTrail")}</Text>
          <Text style={s.body}>
            {t("screenOnlyPublishedSourcedTrailsAreShownIn")}</Text>
          <Action variant="primary" title={t("screenBrowseAllTrails")} onPress={() => router.replace('/trails')} />
        </View>
      </JourneyScreen>
    );
  }

  const record = progressMap[trail.id] ?? null;
  const activeStopIndex = record?.activeStopIndex ?? 0;
  const summary = computeTrailProgressSummary(trail, record);
  const durations = computeTrailDurations(enriched.stops, relaxedPace);
  const themeMeta = THEME_META[trail.theme];
  const { markers, omittedStops } = buildTrailMapMarkers(enriched.stops, record, activeStopIndex);

  const mutateProgress = async (
    updater: (current: TrailsProgressMap) => TrailsProgressMap
  ) => {
    if (storageError) return;
    try {
      const next = await persistTrailsProgress(updater);
      setProgressMap(next);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Could not save trail progress.'
      );
    }
  };

  const handlePlanTripWithTrail = () => {
    const draft = buildTrailTripDraft(trail, tripPrefs, relaxedPace);
    setDestinationState(trail.state);
    setPlannerDraft(draft);
    setTripNotice(
      `Prepared a ${trail.city} trip draft with all ${trail.stops.length} trail stops in Must visit.`
    );
    router.push({
      pathname: '/trip-preferences',
      params: { resume: '1', draft: '1', city: trail.city },
    });
  };

  return (
    <JourneyScreen light parent="/trails" title={trail.title}>
      <View style={styles.heroCard}>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: themeMeta.badgeBg }]}>
            <themeMeta.Icon size={14} color={themeMeta.accent} />
            <Text style={[styles.badgeText, { color: themeMeta.accent }]}>
              {themeMeta.label}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: G.subtle }]}>
            <ShieldCheck size={14} color={G.action} />
            <Text style={[styles.badgeText, { color: G.action }]}>
              {trail.sources.length} {trail.sources.length === 1 ? t("screenSource") : t("screenSources2")}
            </Text>
          </View>
        </View>

        <Text style={styles.location}>
          {trail.city}, {trail.state}
        </Text>
        <Text style={s.body}>{trail.subtitle}</Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaPill}>
            <Clock size={15} color={G.action} />
            <Text style={styles.metaText}>
              {formatDurationMinutes(
                relaxedPace ? durations.relaxedTotalMin : durations.totalKnownMin
              )}
              {relaxedPace ? t("screenRelaxed") : ''}
              {durations.hasUnknownVisit || durations.hasUnknownTravel ? t("screenPartial") : ''}
            </Text>
          </View>
          <View style={styles.metaPill}>
            <Navigation size={15} color={G.action} />
            <Text style={styles.metaText}>
              {trail.distanceKm !== null
                ? `${trail.distanceKm.toFixed(1)} km route`
                : t("screenDistanceUnavailable")}
            </Text>
          </View>
        </View>

        <Text style={s.secondary}>Best time: {trail.bestTime}</Text>

        <Text style={styles.catalogStatus}>
          {catalogQuery.loading
            ? t("screenCheckingLivePlacesCatalog")
            : enriched.catalogResolved
              ? `Catalog match: ${enriched.matchedCount} of ${enriched.stops.length} stops linked to live Places`
              : t("screenLivePlacesCatalogUnavailableShowingSourcedEditorial")}
        </Text>
      </View>

      {storageError && (
        <View style={styles.alertBox} accessibilityRole="alert">
          <Text style={styles.alertText}>{storageError}</Text>
          <Action title={t("screenRetryReadingTrailProgress")} onPress={() => void reloadStorage()} />
        </View>
      )}

      <View style={styles.progressPanel}>
        <View style={styles.progressTop}>
          <Text accessibilityRole="header" style={styles.progressHeading}>
            Walkthrough progress · {summary.completedCount}/{summary.totalStops} visited
          </Text>
          {summary.skippedCount > 0 && (
            <Text style={styles.skippedCount}>{summary.skippedCount} skipped</Text>
          )}
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${summary.percentComplete}%` }]} />
        </View>
        <View style={styles.progressActions}>
          <Action
            variant="primary"
            title={
              record
                ? summary.nextPendingStop
                  ? `Resume Stop ${
                      enriched.stops.findIndex((x) => x.id === summary.nextPendingStop?.id) + 1
                    }: ${summary.nextPendingStop.name}`
                  : t("screenReviewTrailStops")
                : t("screenStartWalkingThisTrail")
            }
            onPress={() =>
              void mutateProgress((curr) => startOrResumeTrail(curr, trail).map)
            }
          />
          {record && !confirmReset && (
            <Action
              title={t("screenResetProgress")}
              icon={<RotateCcw size={15} color={G.action} />}
              onPress={() => setConfirmReset(true)}
            />
          )}
          {confirmReset && (
            <View style={s.row}>
              <Action
                variant="danger"
                title={t("screenConfirmResetTrailProgress")}
                onPress={() => {
                  setConfirmReset(false);
                  void mutateProgress((curr) => resetTrailProgress(curr, trail.id));
                }}
              />
              <Action title={t("screenKeepProgress")} onPress={() => setConfirmReset(false)} />
            </View>
          )}
        </View>
      </View>

      <View style={styles.mapSection}>
        <TripMap markers={markers} focus={`${trail.id}:${activeStopIndex}`} />
        {omittedStops.length > 0 && (
          <View style={styles.omittedNote}>
            <TriangleAlert size={16} color={G.warning} />
            <Text style={styles.omittedText}>
              Omitted from map (no verified coordinates):{' '}
              {omittedStops.map((stop) => `#${stop.order} ${stop.name}`).join(', ')}
            </Text>
          </View>
        )}
      </View>

      <TrailWalkthrough
        city={trail.city}
        stateName={trail.state}
        stops={enriched.stops}
        activeStopIndex={activeStopIndex}
        record={record}
        relaxedPace={relaxedPace}
        onSelectStop={(index) =>
          void mutateProgress((curr) => setActiveStopIndex(curr, trail, index))
        }
        onCompleteStop={(stopId) =>
          void mutateProgress((curr) => completeTrailStop(curr, trail, stopId))
        }
        onSkipStop={(stopId, reason) =>
          void mutateProgress((curr) => skipTrailStop(curr, trail, stopId, reason))
        }
        onResumeSkippedStop={(stopId) =>
          void mutateProgress((curr) => resumeSkippedStop(curr, trail, stopId))
        }
      />

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Accessibility size={18} color={G.action} />
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenAccessibilityTerrainNotes")}</Text>
        </View>
        <LocalizedTravelText text={trail.accessibility.summary} style={s.body} />
        <Text style={s.secondary}>Terrain: {trail.accessibility.terrain}</Text>
        <Text style={s.secondary}>Rest & pacing: {trail.accessibility.restNotes}</Text>
        <Text style={styles.unverifiedTag}>
          {trail.accessibility.verified
            ? t("screenFieldVerifiedAccessibilityNotes")
            : t("screenEditorialNotesStepFreeConditionsAreNot")}
        </Text>
      </View>

      {trail.linkedStories.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <BookOpen size={18} color={G.action} />
            <Text accessibilityRole="header" style={s.heading}>
              {t("screenLinkedStoriesContext")}</Text>
          </View>
          {trail.linkedStories.map((story) => (
            <View key={story.title} style={styles.storyItem}>
              <Text style={styles.storyTitle}>{story.title}</Text>
              <LocalizedTravelText text={story.summary} style={s.secondary} />
              <Text style={styles.storySource}>Source: {story.sourceTitle}</Text>
              <Action title={t("screenOpenStory")} onPress={() => router.push(story.route as never)} />
            </View>
          ))}
        </View>
      )}

      <TrailStampCard
        trail={trail}
        stops={enriched.stops}
        record={record}
        onClaimManualStamp={() =>
          mutateProgress((curr) => claimManualTrailStamp(curr, trail))
        }
      />

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Briefcase size={18} color={G.action} />
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenAddTrailToATrip")}</Text>
        </View>
        <Text style={s.secondary}>
          Pre-fill the Aaroh Trip Planner with {trail.city} and these {trail.stops.length} stops in Must visit without changing your existing saved itinerary.
        </Text>
        <Action
          variant="primary"
          title={`Plan a ${trail.city} trip with this trail`}
          onPress={handlePlanTripWithTrail}
        />
        {activePlan && (
          <Action
            title={`Open active trip (${activePlan.destination})`}
            onPress={() => router.push('/itinerary')}
          />
        )}
        <Action
          title={`Compare route order in ${trail.city}`}
          onPress={() =>
            router.push({ pathname: '/route-order', params: { city: trail.city } })
          }
        />
        {tripNotice && (
          <Text accessibilityLiveRegion="polite" style={styles.noticeText}>
            {tripNotice}
          </Text>
        )}
      </View>

      <TrailDataInspector
        completeness={enriched.completeness}
        catalogResolved={enriched.catalogResolved}
        sources={trail.sources}
      />
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: '#FFFDF8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
  },
  location: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.emphasis,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: G.subtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  metaText: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 13,
    color: G.action,
  },
  catalogStatus: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 12,
    color: G.secondary,
  },
  alertBox: {
    backgroundColor: '#FCEBEC',
    borderRadius: 14,
    padding: SPACING.md,
    gap: 10,
  },
  alertText: {
    ...typeStyles.body,
    color: G.danger,
  },
  progressPanel: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 10,
  },
  progressTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressHeading: {
    ...typeStyles.action,
    color: G.text,
  },
  skippedCount: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.emphasis,
  },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: G.subtle,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: G.action,
  },
  progressActions: {
    gap: 8,
  },
  mapSection: {
    gap: 8,
  },
  omittedNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FAEDD5',
    borderRadius: 12,
    padding: 12,
  },
  omittedText: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.warning,
    flex: 1,
  },
  card: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  unverifiedTag: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
    color: G.warning,
  },
  storyItem: {
    backgroundColor: G.canvas,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  storyTitle: {
    ...typeStyles.action,
    color: G.text,
  },
  storySource: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 12,
    color: G.secondary,
  },
  noticeText: {
    ...typeStyles.secondary,
    color: G.action,
  },
});
