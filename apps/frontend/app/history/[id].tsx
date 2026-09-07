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

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getHistoryEntry } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

function formatYear(year: number | null): string {
  if (year == null) return "";
  return year < 0 ? `${Math.abs(year)} BCE` : `${year}`;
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
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (error || !entry) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Couldn’t load this event.</Text>
        <PressableScale style={styles.cta} onPress={refetch}>
          <Text style={styles.ctaText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.body}>
        <PressableScale onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </PressableScale>
        <Text style={styles.year}>
          {[formatYear(entry.year), entry.era].filter(Boolean).join(" · ")}
        </Text>
        <Text style={styles.title}>{entry.eventTitle}</Text>
        {entry.placeName ? (
          <Text style={styles.place}>📍 {entry.placeName}</Text>
        ) : null}
        {entry.description ? (
          <Text style={styles.copy}>{entry.description}</Text>
        ) : null}
        <PressableScale
          style={styles.cta}
          onPress={() =>
            router.push({
              pathname: "/place-hub",
              params: {
                city: entry.placeName ?? "",
                place: entry.placeName ?? "",
              },
            })
          }
        >
          <Text style={styles.ctaText}>Open related place →</Text>
        </PressableScale>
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
  },
  error: { color: COLORS.white, fontFamily: FONT_FAMILY.sansBold },
  body: { padding: 20, paddingBottom: 48 },
  back: { color: COLORS.white, fontWeight: "700", marginBottom: 16 },
  year: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    letterSpacing: 1,
  },
  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.hero,
    marginTop: 8,
  },
  place: { color: "#9FD3FF", marginTop: 10, fontWeight: "700" },
  copy: {
    color: COLORS.text,
    marginTop: 18,
    fontSize: FONT_SIZE.body,
    lineHeight: 26,
  },
  cta: {
    marginTop: 28,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
});
