import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from "react-native";
import { Pressable } from "../../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";

import TimelineCard from "../../components/cards/TimelineCard";
import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import {
  getHistory,
  type HistoryEntry,
  type HistoryPeriod,
} from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const PERIODS: { key: HistoryPeriod; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ancient", label: "Ancient" },
  { key: "medieval", label: "Medieval" },
  { key: "modern", label: "Modern" },
];

const PAGE_SIZE = 20;

// History is linked from Explore; fall back there when opened directly.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/explore");
}

function formatYear(year: number | null): string {
  if (year == null) return "";
  return year < 0 ? `${Math.abs(year)} BCE` : `${year}`;
}

function formatEra(era: string | null): string {
  if (!era) return "";
  return `${era.charAt(0).toUpperCase()}${era.slice(1)} era`;
}

function toCard(h: HistoryEntry) {
  return {
    id: h.id,
    title: h.eventTitle,
    // Undated entries show their stored era instead of an empty badge.
    year: formatYear(h.year) || formatEra(h.era),
    description: h.description ?? "",
  };
}

export default function HistoryScreen() {
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: HistoryEntry[]; total: number }>({
    items: [],
    total: 0,
  });

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getHistory({ period, page, limit: PAGE_SIZE }, signal),
    [period, page]
  );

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
  const firstLoad = page === 1 && loading;
  const firstError = page === 1 && !loading && error;
  const hasMore = shown.length < total;
  const items = (firstLoad || firstError ? [] : shown).map(toCard);

  const pickPeriod = (next: HistoryPeriod) => {
    if (next === period) return;
    setPeriod(next);
    setPage(1);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <TimelineCard
            item={{ ...item, isLast: index === items.length - 1 && !hasMore }}
          />
        )}
        ListHeaderComponent={
          <>
            <PressableScale
              style={styles.back}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft color={COLORS.white} size={22} />
              <Text style={styles.backText}>Back</Text>
            </PressableScale>

            <Text style={styles.heading} accessibilityRole="header">
              History
            </Text>
            <Text style={styles.subheading}>
              Browse events by era or compare two views of the Taj Mahal.
            </Text>
            <PressableScale style={[editorialStyles.cultureCard, { padding: 16, marginVertical: 14 }]}
              accessibilityRole="button" onPress={() => router.push("/monument-time")}>
              <Text style={{ color: COLORS.text, fontSize: 21, ...editorialStyles.title }}>A Journey Through Time</Text>
              <Text style={{ color: COLORS.subtitle, ...editorialStyles.subtitle }}>Compare photographs · circa 1900 and 2016 →</Text>
            </PressableScale>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroll}
              contentContainerStyle={styles.chipRow}
            >
              {PERIODS.map((item) => {
                const active = period === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => pickPeriod(item.key)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      item.key === "all" ? "All periods" : `${item.label} period`
                    }
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {period === "modern" ? (
              <Text style={styles.note}>
                Includes the colonial era and India after 1947.
              </Text>
            ) : null}

            {!firstLoad && !firstError && total > 0 ? (
              <Text style={styles.count} accessibilityLiveRegion="polite">
                {total} {total === 1 ? "entry" : "entries"}
              </Text>
            ) : null}
          </>
        }
        ListEmptyComponent={
          firstLoad ? (
            <ActivityIndicator
              color={COLORS.primary}
              style={styles.spinner}
              accessibilityLabel="Loading history"
            />
          ) : firstError ? (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>Couldn’t load the timeline.</Text>
              <Text style={styles.empty}>{firstError.message}</Text>
              <PressableScale
                style={styles.cta}
                onPress={refetch}
                accessibilityRole="button"
                accessibilityLabel="Retry loading history"
              >
                <Text style={styles.ctaText}>Retry</Text>
              </PressableScale>
            </View>
          ) : (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>
                {period === "all"
                  ? "No history entries yet"
                  : "No entries for this period yet"}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          items.length === 0 ? null : page > 1 && loading ? (
            <ActivityIndicator
              color={COLORS.primary}
              style={styles.footerSpinner}
              accessibilityLabel="Loading more entries"
            />
          ) : page > 1 && error ? (
            <View style={styles.footer}>
              <Text style={styles.empty}>Couldn’t load more entries.</Text>
              <PressableScale
                style={styles.ctaGhost}
                onPress={refetch}
                accessibilityRole="button"
                accessibilityLabel="Retry loading more entries"
              >
                <Text style={styles.ctaGhostText}>Retry</Text>
              </PressableScale>
            </View>
          ) : hasMore ? (
            <PressableScale
              style={styles.ctaGhost}
              onPress={() => setPage((p) => p + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Load more entries, ${shown.length} of ${total} shown`}
            >
              <Text style={styles.ctaGhostText}>Load more</Text>
            </PressableScale>
          ) : null
        }
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingRight: 8,
  },
  backText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    marginLeft: 2,
  },
  heading: {
    color: COLORS.white,
    fontSize: 34,
    marginTop: 4,
    ...editorialStyles.title,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 16,
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.subtitle,
  },
  chipScroll: {
    flexGrow: 0,
    marginBottom: 8,
  },
  chipRow: {
    alignItems: "center",
    gap: 8,
  },
  pill: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: TOUCH_TARGET / 2,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    justifyContent: "center",
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  pillTextActive: {
    color: COLORS.white,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    marginTop: 2,
  },
  count: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
    marginTop: 6,
    marginBottom: 14,
  },
  spinner: {
    marginTop: 40,
  },
  state: {
    alignItems: "center",
    marginTop: 32,
    paddingHorizontal: 12,
  },
  stateTitle: {
    color: COLORS.white,
    fontSize: FONT_SIZE.subHeading,
    textAlign: "center",
    ...editorialStyles.title,
  },
  empty: {
    textAlign: "center",
    color: COLORS.subtitle,
    marginTop: 8,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  footer: {
    alignItems: "center",
    marginTop: 4,
  },
  footerSpinner: {
    marginVertical: 20,
  },
  cta: {
    marginTop: 18,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  ctaText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body,
  },
  ctaGhost: {
    alignSelf: "center",
    marginTop: 14,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  ctaGhostText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
});
