import { useAppLanguage } from "../../providers/AppLanguageProvider";
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Compass, RotateCcw, Search, Stamp } from 'lucide-react-native';
import JourneyScreen, { Action, guideStyles as s } from '../../components/common/JourneyScreen';
import Text from '../../components/common/ReadableText';
import { Pressable, TextInput } from '../../components/common/EditorialControls';
import TrailCard from '../../components/trails/TrailCard';
import { PUBLISHED_TRAILS } from '../../constants/trailsCatalog';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import {
  computeTrailProgressSummary,
  findMostRecentActiveTrail,
  TRAIL_THEMES,
  type TrailTheme,
  type TrailsProgressMap,
} from '../../lib/trails';
import { loadTrailsProgress } from '../../lib/trailsStorage';
import { useSuvidha } from '../../stores/suvidhaStore';

export default function TrailsDirectoryScreen() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ theme?: string; city?: string; state?: string; trail?: string }>();
  const { relaxedPace } = useSuvidha();

  const initialTheme: TrailTheme | 'all' =
    typeof params.theme === 'string' && TRAIL_THEMES.some((t) => t.id === params.theme)
      ? (params.theme as TrailTheme)
      : 'all';
  const initialCity = typeof params.city === 'string' ? params.city.trim() : 'all';
  const initialState = typeof params.state === 'string' ? params.state.trim() : '';

  const [selectedTheme, setSelectedTheme] = useState<TrailTheme | 'all'>(initialTheme);
  const [selectedCity, setSelectedCity] = useState<string>(initialCity || 'all');
  const [selectedState, setSelectedState] = useState<string>(initialCity ? '' : initialState);
  const [query, setQuery] = useState('');
  const [progressMap, setProgressMap] = useState<TrailsProgressMap>({});
  const [storageError, setStorageError] = useState<string | null>(null);

  const loadProgress = useCallback(async () => {
    try {
      const next = await loadTrailsProgress();
      setProgressMap(next);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        err instanceof Error ? err.message : 'Saved trail progress could not be read.'
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProgress();
    }, [loadProgress])
  );

  const cities = useMemo(
    () => Array.from(new Set(PUBLISHED_TRAILS.map((t) => t.city))).sort(),
    []
  );

  const filteredTrails = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PUBLISHED_TRAILS.filter((trail) => {
      if (selectedTheme !== 'all' && trail.theme !== selectedTheme) return false;
      if (selectedCity !== 'all' && trail.city.toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }
      if (selectedState && trail.state.toLowerCase() !== selectedState.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${trail.title} ${trail.subtitle} ${trail.city} ${trail.state} ${trail.theme} ${trail.stops
          .map((st) => st.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedTheme, selectedCity, selectedState, query]);

  const activeResume = useMemo(
    () => findMostRecentActiveTrail(PUBLISHED_TRAILS, progressMap),
    [progressMap]
  );

  const manualStampCount = useMemo(
    () => Object.values(progressMap).filter((rec) => rec.manualStamp !== null).length,
    [progressMap]
  );

  const highlightedTrail =
    typeof params.trail === 'string'
      ? filteredTrails.find((t) => t.id === params.trail || t.slug === params.trail)
      : undefined;
  const featuredTrail = highlightedTrail ?? filteredTrails[0] ?? null;
  const remainingTrails = featuredTrail
    ? filteredTrails.filter((t) => t.id !== featuredTrail.id)
    : [];

  return (
    <JourneyScreen
      light
      parent="/explore"
      title={t("screenAarohTrails")}
      intro={t("screenSelfGuidedHeritageFoodMarketCinemaArchitecture")}
    >
      {storageError && (
        <View style={styles.alertBox} accessibilityRole="alert">
          <Text style={styles.alertText}>{storageError}</Text>
          <Action title={t("screenRetryReadingTrailProgress")} onPress={() => void loadProgress()} />
        </View>
      )}

      {activeResume && (
        <View style={styles.resumeCard}>
          <View style={styles.resumeRow}>
            <RotateCcw size={18} color={G.action} />
            <Text style={styles.resumeEyebrow}>RESUME IN-PROGRESS TRAIL</Text>
          </View>
          <Text style={styles.resumeTitle}>{activeResume.trail.title}</Text>
          <Text style={styles.resumeMeta}>
            {(() => {
              const summary = computeTrailProgressSummary(
                activeResume.trail,
                activeResume.record
              );
              return `Stop ${activeResume.record.activeStopIndex + 1} of ${summary.totalStops} · ${summary.completedCount} visited${
                summary.skippedCount > 0 ? `, ${summary.skippedCount} skipped` : ''
              }`;
            })()}
          </Text>
          <Action
            variant="primary"
            title={`Continue ${activeResume.trail.city} walk`}
            onPress={() => router.push(`/trails/${activeResume.trail.id}`)}
          />
        </View>
      )}

      <View style={styles.filterPanel}>
        <View style={styles.searchWrap}>
          <Search size={18} color={G.secondary} />
          <TextInput
            accessibilityLabel={t("screenSearchTrailsByCityThemeOrStop")}
            value={query}
            onChangeText={setQuery}
            placeholder={t("screenSearchPuneMisalOldDelhiTextiles")}
            style={styles.searchInput}
          />
        </View>

        <View style={styles.chipSection}>
          <Text style={styles.chipLabel}>{t("screenThemes")}</Text>
          <View style={styles.chipRow}>
            <FilterChip
              label={t("screenAllThemes")}
              selected={selectedTheme === 'all'}
              onPress={() => setSelectedTheme('all')}
            />
            {TRAIL_THEMES.map((theme) => (
              <FilterChip
                key={theme.id}
                label={theme.label}
                selected={selectedTheme === theme.id}
                onPress={() => setSelectedTheme(theme.id)}
              />
            ))}
          </View>
        </View>

        <View style={styles.chipSection}>
          <Text style={styles.chipLabel}>{t("screenCities")}</Text>
          <View style={styles.chipRow}>
            <FilterChip
              label={t("screenAllCities")}
              selected={selectedCity === 'all'}
              onPress={() => {
                setSelectedCity('all');
                setSelectedState('');
              }}
            />
            {cities.map((city) => (
              <FilterChip
                key={city}
                label={city}
                selected={selectedCity.toLowerCase() === city.toLowerCase()}
                onPress={() => {
                  setSelectedCity(city);
                  setSelectedState('');
                }}
              />
            ))}
            {!!selectedState && (
              <FilterChip
                label={`State: ${selectedState} ×`}
                selected
                onPress={() => setSelectedState('')}
              />
            )}
          </View>
        </View>
      </View>

      {filteredTrails.length === 0 ? (
        <View style={styles.emptyBox}>
          <Compass size={26} color={G.action} />
          <Text style={s.heading}>{t("screenNoMatchingSourcedTrails")}</Text>
          <Text style={s.secondary}>
            Only published routes with verified sources appear here. Clear filters to browse all {PUBLISHED_TRAILS.length} curated trails.
          </Text>
          <Action
            title={t("screenShowAllTrails")}
            onPress={() => {
              setSelectedTheme('all');
              setSelectedCity('all');
              setSelectedState('');
              setQuery('');
            }}
          />
        </View>
      ) : (
        <View style={styles.list}>
          {featuredTrail && (
            <TrailCard
              featured
              trail={featuredTrail}
              record={progressMap[featuredTrail.id] ?? null}
              relaxedPace={relaxedPace}
              onOpen={() => router.push(`/trails/${featuredTrail.id}`)}
            />
          )}

          {remainingTrails.map((trail) => (
            <TrailCard
              key={trail.id}
              trail={trail}
              record={progressMap[trail.id] ?? null}
              relaxedPace={relaxedPace}
              onOpen={() => router.push(`/trails/${trail.id}`)}
            />
          ))}
        </View>
      )}

      <View style={styles.footerPanel}>
        <View style={styles.footerRow}>
          <Stamp size={18} color={G.emphasis} />
          <Text style={styles.footerTitle}>
            Manual trail stamps collected: {manualStampCount}
          </Text>
        </View>
        <Text style={s.secondary}>
          {t("screenSelfGuidedTrailCompletionStaysOnThis")}</Text>
        <View style={s.row}>
          <Action title={t("screenOpenCulturalPassport")} onPress={() => router.push('/passport')} />
          <Action title={t("screenExploreIndia")} onPress={() => router.push('/explore')} />
        </View>
      </View>
    </JourneyScreen>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  resumeCard: {
    backgroundColor: G.subtle,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.action,
    padding: SPACING.md,
    gap: 8,
  },
  resumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  resumeEyebrow: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: G.action,
  },
  resumeTitle: {
    ...typeStyles.section,
    color: G.text,
  },
  resumeMeta: {
    ...typeStyles.secondary,
    color: G.secondary,
  },
  filterPanel: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 12,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.line,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    fontFamily: FONT_FAMILY.sans,
    fontSize: 15,
    color: G.text,
  },
  chipSection: {
    gap: 6,
  },
  chipLabel: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
    color: G.secondary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: G.action,
    borderColor: G.action,
  },
  chipText: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 13,
    color: G.text,
  },
  chipTextSelected: {
    color: G.inverse,
  },
  list: {
    gap: SPACING.md,
  },
  emptyBox: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.lg,
    gap: 10,
    alignItems: 'flex-start',
  },
  footerPanel: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerTitle: {
    ...typeStyles.action,
    color: G.text,
  },
});
