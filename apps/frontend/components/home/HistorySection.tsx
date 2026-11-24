import React from "react";
import { StyleSheet, View } from "react-native";

import TimelineCard from "../cards/TimelineCard";
import { QueryFeedback } from "../common/JourneyScreen";
import SectionHeader from "../common/SectionHeader";

import { getHistory, type HistoryEntry } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useRouter } from "expo-router";

function formatYear(year: number | null): string {
  if (year == null) return "";
  return year < 0 ? `${Math.abs(year)} BCE` : `${year}`;
}

function toCard(h: HistoryEntry) {
  return {
    id: h.id,
    year: formatYear(h.year),
    title: h.eventTitle,
    description: h.description ?? "",
  };
}

/**
 * Vertical timeline with a connecting rail — history reads as a flowing
 * story down the page instead of a horizontal row of identical cards.
 */
export default function HistorySection() {
  const router = useRouter();

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getHistory({ limit: 4 }, signal),
    []
  );
  const items = (data?.items ?? []).map(toCard);

  return (
    <>
      <SectionHeader
        title="Journey Through History"
        showViewAll
        onPress={() => router.push("/(tabs)/history" as any)}
      />

      <View style={styles.timeline}>
        <QueryFeedback loading={loading} error={error} retry={refetch} empty={!items.length ? "History coverage is expanding soon." : undefined} />
        {items.map((item, i) => (
          <TimelineCard key={item.id} item={{ ...item, isLast: i === items.length - 1 }} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  timeline: {
    marginHorizontal: 20,
  },
});
