import React from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, ChevronLeft, Clock, MapPin, Sparkles } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import FestivalReminder from "../../components/festivals/FestivalReminder";
import StatusMessage, {
  CTA_BACKGROUND,
  apiErrorText,
} from "../../components/festivals/StatusMessage";
import {
  durationLabel,
  festivalImage,
  monthName,
  regionLabel,
} from "../../components/festivals/festivalFormat";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getFestival, type Festival } from "../../services/endpoints";
import { useAppStore } from "../../stores/appStore";

function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/festivals");
}

/**
 * Festival detail (§5.8): where and when it is celebrated, what happens,
 * a reminder, and a hand-off into the AI planner.
 */
export default function FestivalDetail() {
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  const festivalId = Array.isArray(id) ? id[0] : id;

  const { data: festival, loading, error, refetch } = useApiQuery(
    (signal) => (festivalId ? getFestival(festivalId, signal) : Promise.resolve(null)),
    [festivalId]
  );

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.body}>
        <PressableScale
          haptic={false}
          style={styles.back}
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
        >
          <ChevronLeft color={COLORS.text} size={22} />
          <Text style={styles.backText}>Back</Text>
        </PressableScale>

        {loading ? (
          <StatusMessage loading title="Loading festival…" />
        ) : error && error.status === 404 ? (
          <StatusMessage
            title="This festival isn’t in our calendar"
            body="It may have been removed. Browse the calendar for others."
            actionLabel="Open the calendar"
            onAction={() => router.navigate("/festivals")}
          />
        ) : error || !festival ? (
          <StatusMessage
            title="Couldn’t load this festival"
            body={apiErrorText(error, "Something went wrong on our side.")}
            actionLabel="Retry"
            onAction={refetch}
          />
        ) : (
          <FestivalBody festival={festival} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FestivalBody({ festival }: { festival: Festival }) {
  const setDestinationState = useAppStore((s) => s.setDestinationState);

  const month = monthName(festival.month);
  const duration = durationLabel(festival.durationDays);
  const region = regionLabel(festival);
  const statewide = !festival.isNational && Boolean(festival.stateName);

  // The planner takes its destination from the store's destinationState and
  // pre-fills dates in the festival month from the `month` param.
  const planTrip = () => {
    const params = festival.month ? { month: String(festival.month) } : {};
    if (statewide && festival.stateName) {
      setDestinationState(festival.stateName);
      router.push({ pathname: "/trip-preferences", params });
    } else {
      router.push({ pathname: "/state-selector", params });
    }
  };

  const planHint = [
    statewide ? null : "Choose a state to celebrate in first.",
    month ? `Dates start in ${month}; check this year's festival dates before you book.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Image
        source={{ uri: festivalImage(festival.name) }}
        style={styles.image}
        accessible={false}
        accessibilityIgnoresInvertColors
      />

      <View style={styles.kickerRow}>
        <MapPin color={COLORS.primary} size={14} />
        <Text style={styles.kicker}>{region}</Text>
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {festival.name}
      </Text>

      <View style={styles.facts}>
        <View style={styles.fact}>
          <CalendarDays color={COLORS.gold} size={16} />
          <Text style={styles.factText}>
            {month ? `During ${month}` : "Month not listed"}
          </Text>
        </View>
        {duration ? (
          <View style={styles.fact}>
            <Clock color={COLORS.gold} size={16} />
            <Text style={styles.factText}>{duration}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.note}>
        Exact dates change from year to year, so Aaroh lists the month it usually
        falls in. Check local listings before you travel.
      </Text>

      {festival.description ? (
        <>
          <Text style={styles.section} accessibilityRole="header">
            About
          </Text>
          <Text style={styles.copy}>{festival.description}</Text>
        </>
      ) : null}

      {festival.traditions ? (
        <>
          <Text style={styles.section} accessibilityRole="header">
            Traditions
          </Text>
          <Text style={styles.copy}>{festival.traditions}</Text>
        </>
      ) : null}

      <FestivalReminder
        festivalId={festival.id}
        festivalName={festival.name}
        month={festival.month}
      />

      <PressableScale
        style={styles.cta}
        onPress={planTrip}
        accessibilityRole="button"
        accessibilityLabel={`Plan a trip for ${festival.name}`}
        accessibilityHint={planHint || undefined}
      >
        <Sparkles color={COLORS.white} size={18} />
        <Text style={styles.ctaText}>Plan a trip for this festival</Text>
      </PressableScale>
      {planHint ? <Text style={styles.ctaHint}>{planHint}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: 20, paddingBottom: 120 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingRight: SPACING.sm,
    marginLeft: -6,
    marginBottom: SPACING.sm,
  },
  backText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  image: {
    width: "100%",
    height: 220,
    borderRadius: 20,
    backgroundColor: COLORS.card,
  },
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: SPACING.md,
  },
  kicker: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.hero,
    marginTop: 4,
  },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: SPACING.sm,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  factText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: SPACING.sm + 2,
  },
  section: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body,
    marginTop: 22,
    marginBottom: 4,
    letterSpacing: 0.6,
  },
  copy: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 23,
    marginTop: 4,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    marginTop: 28,
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    borderRadius: 28,
    backgroundColor: CTA_BACKGROUND,
  },
  ctaText: {
    flexShrink: 1,
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body,
    textAlign: "center",
  },
  ctaHint: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: SPACING.sm,
    textAlign: "center",
  },
});
