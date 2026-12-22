import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useMemo, useState } from "react";
import { Image, Platform, StyleSheet, View, type GestureResponderEvent } from "react-native";
import { router } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import HistoryTimeline from "../components/discovery/HistoryTimeline";
import {
  AttributedQuotesSection,
  CaptionedShortStoriesSection,
} from "../components/history/CaptionedStories";
import { ExplainedTriviaSection, MonumentQuiz } from "../components/history/MonumentQuiz";
import SwipeableTimeline from "../components/history/SwipeableTimeline";
import {
  ArchitecturalSpotting,
  HistoricalMapOverlay,
  MughalFamilyTree,
  RelatedFilmsAndLiterature,
} from "../components/history/TajComparisonLab";
import { GUIDE as G } from "../constants/colors";
import { CURATED_MEDIA, HISTORIC_TAJ } from "../constants/curatedMedia";
import { HERITAGE_TRIVIA, TAJ_MILESTONES } from "../constants/historyEnrichment";
import { useApiQuery } from "../hooks/useApiQuery";
import { getHistory } from "../services/endpoints/history";

const today = CURATED_MEDIA[0];

export default function MonumentTimeScreen() {
  const { t } = useAppLanguage();
  const [compareMode, setCompareMode] = useState<"slider" | "sideBySide">("slider");
  const [percent, setPercent] = useState(50);
  const [width, setWidth] = useState(320);
  const [showHistory, setShowHistory] = useState(false);
  const [failed, setFailed] = useState(false);

  const history = useApiQuery((signal) => getHistory({ placeId: today.id, limit: 20 }, signal));
  const adjust = (value: number) => setPercent(Math.max(0, Math.min(100, Math.round(value))));
  const move = (e: GestureResponderEvent) => adjust((e.nativeEvent.locationX / width) * 100);
  const label = "Historic photo visible";

  const tajTrivia = useMemo(
    () => HERITAGE_TRIVIA.filter((item) => item.topic.startsWith("Taj Mahal")),
    []
  );

  return (
    <JourneyScreen
      light
      parent="/history"
      title={t("screenTajMahalThenNow")}
    >
      <View style={s.group}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Text style={s.secondary}>{t("screenArchivalC18901900")}</Text>
          <Text style={s.secondary}>{t("screenContemporary2016")}</Text>
        </View>

        {failed ? (
          <>
            <Text accessibilityRole="alert" style={s.body}>
              {t("screenTheComparisonPhotosCouldnTLoad")}</Text>
            <Action title={t("tryAgain")} onPress={() => setFailed(false)} />
          </>
        ) : compareMode === "sideBySide" ? (
          <View style={styles.sideBySideRow}>
            <View style={styles.sideCard}>
              <View style={styles.sidePhoto}>
                <Image
                  source={HISTORIC_TAJ.image}
                  onError={() => setFailed(true)}
                  resizeMode="cover"
                  style={{ width: "100%", height: "100%" }}
                  accessibilityLabel={t("screenTajMahalPhotochromAround18901900")}
                />
              </View>
              <Text style={styles.sideLabel}>{t("screenArchivalPhotochromC18901900")}</Text>
              <Text style={s.secondary}>
                {HISTORIC_TAJ.author} · {HISTORIC_TAJ.license}
              </Text>
            </View>
            <View style={styles.sideCard}>
              <View style={styles.sidePhoto}>
                <Image
                  source={today.image}
                  onError={() => setFailed(true)}
                  resizeMode="cover"
                  style={{ width: "100%", height: "100%" }}
                  accessibilityLabel={t("screenTajMahalIn2016")}
                />
              </View>
              <Text style={styles.sideLabel}>{t("screenContemporaryPhotograph2016")}</Text>
              <Text style={s.secondary}>
                {today.author} · {today.license}
              </Text>
            </View>
          </View>
        ) : (
          <>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={move}
              onResponderMove={move}
              style={{
                height: Math.max(218, width * 0.65),
                overflow: "hidden",
                borderRadius: 16,
                backgroundColor: G.subtle,
              }}
            >
              <View pointerEvents="none" style={{ flex: 1 }}>
                <Image
                  source={today.image}
                  onError={() => setFailed(true)}
                  style={{ width: "100%", height: "100%" }}
                  accessibilityLabel={t("screenTajMahalIn2016")}
                />
              </View>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  height: "100%",
                  width: (percent * width) / 100,
                  overflow: "hidden",
                }}
              >
                <Image
                  source={HISTORIC_TAJ.image}
                  onError={() => setFailed(true)}
                  style={{ width, height: "100%" }}
                  accessibilityLabel={t("screenTajMahalPhotochromAround18901900")}
                />
              </View>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: `${percent}%`,
                  height: "100%",
                  width: 3,
                  backgroundColor: G.inverse,
                }}
              />
            </View>
            {Platform.OS === "web" ? (
              <input
                aria-label={label}
                type="range"
                min={0}
                max={100}
                value={percent}
                aria-valuetext={percent + "%"}
                onChange={(e) => adjust(e.target.valueAsNumber)}
                style={{ accentColor: G.action, height: 48, margin: 0, width: "100%" }}
              />
            ) : (
              <View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={label}
                accessibilityValue={{ min: 0, max: 100, now: percent }}
                accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                onAccessibilityAction={(e) =>
                  adjust(percent + (e.nativeEvent.actionName === "increment" ? 5 : -5))
                }
              >
                <Text style={s.secondary}>
                  Drag across the photos · {percent}% historic view
                </Text>
              </View>
            )}
          </>
        )}

        <View style={s.row}>
          <Action
            variant={compareMode === "slider" ? "primary" : "secondary"}
            title={t("screenThenNow")}
            onPress={() => setCompareMode("slider")}
          />
          <Action
            variant={compareMode === "sideBySide" ? "primary" : "secondary"}
            title={t("screenSideBySide")}
            onPress={() => setCompareMode("sideBySide")}
          />
        </View>

        <Action title={t("screenVisitDetails")} onPress={() => router.push(`/destination/${today.id}`)} />
      </View>
      <Action title={showHistory ? t("screenHideHistory") : t("screenExploreTheHistory")} onPress={() => setShowHistory(!showHistory)} />
      {showHistory && <>
      <Action title={t("screenPhotoCredits")} onPress={() => router.push("/credits")} />
      {/* Catalog history entries for Taj Mahal */}
      <Text accessibilityRole="header" style={s.heading}>
        {t("screenStoriesBehindTheMarble")}</Text>
      <QueryFeedback
        loading={history.loading}
        error={history.error}
        retry={history.refetch}
        empty={!history.data?.items?.length ? t("screenNoStoriesAreAvailableForThisMonument") : undefined}
      />
      {!!history.data?.items?.length && <HistoryTimeline entries={history.data.items} />}

      {/* Expanded D05 comparison & discovery modules */}
      <HistoricalMapOverlay />
      <SwipeableTimeline title={t("screenTajMahalSwipeableTimeline")} milestones={TAJ_MILESTONES} />
      <MughalFamilyTree />
      <ArchitecturalSpotting />
      <ExplainedTriviaSection items={tajTrivia} title={t("screenTajMahalExplainedTrivia")} />
      <MonumentQuiz />
      <CaptionedShortStoriesSection />
      <AttributedQuotesSection />
      <RelatedFilmsAndLiterature placeId={today.id} />
      </>}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  sideBySideRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  sideCard: {
    flexGrow: 1,
    flexBasis: 240,
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: G.line,
  },
  sidePhoto: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: G.subtle,
  },
  sideLabel: {
    color: G.text,
    fontWeight: "700",
    fontSize: 15,
  },
});
