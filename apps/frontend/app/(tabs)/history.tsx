import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { BookOpen, Calendar, Film, Sparkles } from "lucide-react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { Choice } from "../../components/discovery/CultureControls";
import HistoryTimeline, { eventDate } from "../../components/discovery/HistoryTimeline";
import {
  AttributedQuotesSection,
  CaptionedShortStoriesSection,
} from "../../components/history/CaptionedStories";
import { ExplainedTriviaSection, MonumentQuiz } from "../../components/history/MonumentQuiz";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { readDevice, writeDevice } from "../../lib/deviceStorage";
import {
  getLatestResumeCandidate,
  selectDailyHistory,
  type StorageAdapter,
  type StoryProgress,
} from "../../lib/historyReader";
import {
  getHistory,
  getPlaces,
  getVideos,
  type HistoryEntry,
  type HistoryPeriod,
} from "../../services/endpoints";
import { useAppStore } from "../../stores/appStore";

const PERIODS: { key: HistoryPeriod; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ancient", label: "Ancient" },
  { key: "medieval", label: "Medieval" },
  { key: "modern", label: "Modern" },
];

const FEATURED_STATES = ["Maharashtra", "Rajasthan", "Uttar Pradesh", "Karnataka", "Punjab"];
const PAGE_SIZE = 20;

const deviceAdapter: StorageAdapter = {
  getItem: readDevice,
  setItem: writeDevice,
};

export default function HistoryScreen() {
  const { t } = useAppLanguage();
  const { state: rawState } = useLocalSearchParams<{ state?: string }>();
  const paramState = typeof rawState === "string" ? rawState.trim() : "";
  const storeState = useAppStore((store) => store.destinationState);
  const destinationState = paramState || storeState;
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: HistoryEntry[]; total: number }>({
    items: [],
    total: 0,
  });
  const [resume, setResume] = useState<StoryProgress | null>(null);
  const [today, setToday] = useState(() => new Date());

  useFocusEffect(
    useCallback(() => {
      setToday(new Date());
      let active = true;
      getLatestResumeCandidate(deviceAdapter)
        .then((candidate) => {
          if (active) setResume(candidate);
        })
        .catch(() => {
          if (active) setResume(null);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getHistory({ period, page, limit: PAGE_SIZE }, signal),
    [period, page]
  );

  const statePlaces = useApiQuery(
    (signal) =>
      destinationState ? getPlaces({ state: destinationState, limit: 30 }, signal) : Promise.resolve(null),
    [destinationState]
  );

  const videos = useApiQuery((signal) => getVideos({ page: 1, limit: 4 }, signal), []);

  // Page 1 replaces the list; later pages append (deduped by id).
  useEffect(() => {
    if (!data) return;
    setList((prev) => {
      if (data.page <= 1) return { items: data.items, total: data.total };
      const seen = new Set(prev.items.map((h) => h.id));
      return {
        items: [...prev.items, ...data.items.filter((h) => !seen.has(h.id))],
        total: data.total,
      };
    });
  }, [data]);

  // Read page 1 straight from `data` so switching period never flashes the
  // previous period's entries while the effect above catches up.
  const shown = data && data.page <= 1 ? data.items : list.items;
  const total = data ? data.total : list.total;

  const localPlaceIds = useMemo(
    () => new Set((statePlaces.data?.items ?? []).map((p) => p.id)),
    [statePlaces.data]
  );
  const dailySpotlight = useMemo(
    () =>
      selectDailyHistory(shown, today, {
        preferredState: destinationState,
        localPlaceIds,
      }),
    [shown, today, destinationState, localPlaceIds]
  );

  const storyStates = useMemo(() => {
    if (!destinationState) return FEATURED_STATES;
    return [destinationState, ...FEATURED_STATES.filter((st) => st !== destinationState)];
  }, [destinationState]);

  return (
    <JourneyScreen
      light
      aboveTabBar
      parent="/explore"
      title={t("screenAJourneyThroughTime")}
      intro={t("screenExploreIndiaSPeriodsSourcedMonumentStories")}
    >
      {/* Featured Taj comparison entry */}
      <Action
        variant="primary"
        title={t("screenTajMahalThenNow")}
        onPress={() => router.push("/monument-time")}
      />

      {/* Continue reading if the traveller has a saved checkpoint */}
      {resume && (
        <View style={styles.highlightCard}>
          <View style={[s.row, { alignItems: "center", gap: 8 }]}>
            <BookOpen color={G.action} size={18} />
            <Text style={styles.tag}>
              {resume.completed ? t("screenRecentlyCompleted") : t("screenContinueReading")}
            </Text>
          </View>
          <Text style={s.heading}>{resume.title}</Text>
          <Text style={s.secondary}>
            Scene {resume.currentScene + 1} of {resume.totalScenes}
          </Text>
          <Action
            title={resume.completed ? t("screenReopenVisualStory") : t("screenResumeStory")}
            onPress={() => router.push(resume.route as never)}
          />
        </View>
      )}

      {/* Daily local or all-India history spotlight */}
      {dailySpotlight && (
        <View style={styles.card}>
          <View style={[s.row, { alignItems: "center", gap: 8 }]}>
            <Calendar color={G.emphasis} size={18} />
            <Text style={styles.tag}>Daily history · {dailySpotlight.scopeLabel}</Text>
          </View>
          <Text style={s.secondary}>{eventDate(dailySpotlight.entry)}</Text>
          <Text accessibilityRole="header" style={s.heading}>
            {dailySpotlight.entry.eventTitle}
          </Text>
          {!!dailySpotlight.entry.description && (
            <LocalizedTravelText text={dailySpotlight.entry.description} style={s.body} />
          )}
          <Action
            title={t("screenOpenVisualReader")}
            onPress={() => router.push(`/history/${dailySpotlight.entry.id}`)}
          />
        </View>
      )}

      {/* Era filters & timeline */}
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.heading}>
          {t("screenChooseAnEra")}</Text>
        <View style={s.row}>
          {PERIODS.map(({ key, label }) => (
            <Choice
              key={key}
              label={key === "all" ? t("screenAllPeriods") : label + " period"}
              selected={period === key}
              onPress={() => {
                if (period !== key) {
                  setPeriod(key);
                  setPage(1);
                }
              }}
            >
              {label}
            </Choice>
          ))}
        </View>
      </View>

      {(page > 1 || (!loading && !error)) && shown.length > 0 && (
        <View style={s.group}>
          <Text style={s.secondary} accessibilityLiveRegion="polite">
            {shown.length} of {total} events
          </Text>
          <HistoryTimeline key={period} entries={shown} />
        </View>
      )}
      <QueryFeedback
        loading={loading}
        error={error}
        retry={refetch}
        empty={!shown.length ? t("screenNoEventsHereYetTryAnotherEra") : undefined}
      />
      {!loading && !error && shown.length < total && (
        <Action title={t("screenLoadMore")} onPress={() => setPage(page + 1)} />
      )}

      {/* State stories & regional narration */}
      <View style={styles.card}>
        <View style={[s.row, { alignItems: "center", gap: 8 }]}>
          <Sparkles color={G.action} size={18} />
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenStateStoriesNarration")}</Text>
        </View>
        <Text style={s.body}>
          {t("screenReadMultiSceneRegionalStoriesWithTranscripts")}</Text>
        <View style={s.row}>
          {storyStates.map((st) => (
            <Action
              key={st}
              title={st}
              onPress={() => router.push({ pathname: "/story", params: { state: st } })}
            />
          ))}
        </View>
      </View>

      {/* Curated place videos */}
      <View style={styles.card}>
        <View style={[s.row, { alignItems: "center", gap: 8 }]}>
          <Film color={G.action} size={18} />
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenLandmarkFilms")}</Text>
        </View>
        {videos.loading ? (
          <Text style={s.secondary}>{t("screenCheckingCuratedPlaceFilms")}</Text>
        ) : videos.error ? (
          <Text style={s.secondary}>
            {t("screenCuratedLandmarkFilmsAreUnavailableRightNow")}</Text>
        ) : videos.data?.items.length ? (
          <View style={s.group}>
            {videos.data.items.slice(0, 3).map((v) => (
              <Action
                key={v.id}
                title={[v.title, v.placeName || v.stateName].filter(Boolean).join(" · ")}
                onPress={() => router.push({ pathname: "/videos", params: { videoId: v.id } })}
              />
            ))}
          </View>
        ) : (
          <Text style={s.secondary}>{t("screenNoCuratedPlaceFilmsArePublishedYet")}</Text>
        )}
        <View style={s.row}>
          <Action title={t("screenBrowseLandmarkFilms")} onPress={() => router.push("/videos")} />
          <Action title={t("screenStillPhotoGallery")} onPress={() => router.push("/cinema")} />
        </View>
      </View>

      {/* Captioned short stories, attributed quotes, quiz, and explained trivia */}
      <CaptionedShortStoriesSection />
      <AttributedQuotesSection />
      <MonumentQuiz />
      <ExplainedTriviaSection />

      <Action title={t("screenPhotoCreditsAndLicenses")} onPress={() => router.push("/credits")} />
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  highlightCard: {
    backgroundColor: G.subtle,
    borderRadius: 18,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: G.action,
  },
  card: {
    backgroundColor: G.surface,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: G.line,
  },
  tag: {
    ...typeStyles.secondary,
    color: G.emphasis,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
