import { editorialStyles } from "../../constants/editorialStyles";
import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, MapPin } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getHistoryEntry } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

function formatYear(year: number | null): string {
  if (year == null) return "";
  return year < 0 ? `${Math.abs(year)} BCE` : `${year}`;
}

function formatEra(era: string | null): string {
  if (!era) return "";
  return `${era.charAt(0).toUpperCase()}${era.slice(1)} era`;
}

// Deep links have no history to pop; land on the timeline instead.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/history");
}

function BackButton() {
  return (
    <PressableScale
      style={styles.back}
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <ChevronLeft color={COLORS.white} size={22} />
      <Text style={styles.backText}>Back</Text>
    </PressableScale>
  );
}

export default function HistoryDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entryId = Array.isArray(id) ? id[0] : id;

  const { data: entry, loading, error, refetch } = useApiQuery(
    (signal) => getHistoryEntry(entryId, signal),
    [entryId]
  );

  if (loading || !entryId) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          color={COLORS.primary}
          accessibilityLabel="Loading event"
        />
      </View>
    );
  }

  if (error || !entry) {
    return (
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.topBar}>
          <BackButton />
        </View>
        <View style={styles.center}>
          <Text style={styles.error}>Couldn’t load this event.</Text>
          <PressableScale
            style={styles.cta}
            onPress={refetch}
            accessibilityRole="button"
            accessibilityLabel="Retry loading this event"
          >
            <Text style={styles.ctaText}>Retry</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    );
  }

  const placeId = entry.placeId;
  const placeName = entry.placeName?.trim() || null;

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.body}>
        <BackButton />
        <Text style={styles.year}>
          {[formatYear(entry.year), formatEra(entry.era)]
            .filter(Boolean)
            .join(" · ")}
        </Text>
        <Text style={styles.title} accessibilityRole="header">
          {entry.eventTitle}
        </Text>
        {placeName ? (
          <View
            style={styles.placeRow}
            accessible
            accessibilityLabel={`Place: ${placeName}`}
          >
            <MapPin color={COLORS.accent} size={16} />
            <Text style={styles.place}>{placeName}</Text>
          </View>
        ) : null}
        {entry.description ? (
          <Text style={styles.copy}>{entry.description}</Text>
        ) : null}

        {placeId ? (
          <PressableScale
            style={styles.cta}
            onPress={() => router.push(`/destination/${placeId}`)}
            accessibilityRole="link"
            accessibilityLabel={
              placeName ? `View place: ${placeName}` : "View place"
            }
          >
            <Text style={styles.ctaText}>View place →</Text>
          </PressableScale>
        ) : null}

        {placeName ? (
          <PressableScale
            style={placeId ? styles.ctaGhost : styles.cta}
            onPress={() =>
              router.push({
                pathname: "/place-hub",
                params: {
                  city: placeName,
                  place: placeName,
                },
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`Open related place: ${placeName}`}
          >
            <Text style={placeId ? styles.ctaGhostText : styles.ctaText}>
              Open related place →
            </Text>
          </PressableScale>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  error: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    textAlign: "center",
  },
  body: { padding: 20, paddingBottom: 48 },
  topBar: { paddingHorizontal: 20, paddingTop: 20 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingRight: 8,
    marginBottom: 8,
  },
  backText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    marginLeft: 2,
  },
  year: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    letterSpacing: 1,
  },
  title: {
    color: COLORS.white,
    fontSize: FONT_SIZE.hero,
    marginTop: 8,
    ...editorialStyles.title,
  },
  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  place: {
    flexShrink: 1,
    color: "#9FD3FF",
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  copy: {
    color: COLORS.text,
    marginTop: 18,
    fontSize: FONT_SIZE.body,
    lineHeight: 26,
  },
  cta: {
    marginTop: 28,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
  ctaGhost: {
    marginTop: 12,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaGhostText: { color: COLORS.primary, fontWeight: "800" },
});
