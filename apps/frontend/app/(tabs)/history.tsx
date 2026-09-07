import React from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import TimelineCard from "../../components/cards/TimelineCard";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getHistory, type HistoryEntry } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

function formatYear(year: number | null): string {
  if (year == null) return "";
  return year < 0 ? `${Math.abs(year)} BCE` : `${year}`;
}

function toCard(h: HistoryEntry) {
  return {
    id: h.id,
    title: h.eventTitle,
    year: formatYear(h.year),
    description: h.description ?? "",
  };
}

export default function HistoryScreen() {
  const { data, loading } = useApiQuery(
    (signal) => getHistory({ limit: 50 }, signal),
    []
  );

  const items = (data?.items ?? []).map(toCard);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <TimelineCard
            item={{ ...item, isLast: index === items.length - 1 }}
          />
        )}
        ListHeaderComponent={
          <>
            <Text style={styles.heading}>History</Text>
            <Text style={styles.subheading}>
              A timeline of India's glorious past.
            </Text>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.empty}>No history entries found.</Text>
          )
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
  heading: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.display,
    fontSize: 34,
    marginTop: 8,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 22,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  empty: {
    textAlign: "center",
    color: COLORS.subtitle,
    marginTop: 40,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
});
