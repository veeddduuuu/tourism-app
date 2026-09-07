import React from "react";
import { StyleSheet, View } from "react-native";

import FestivalCard from "../cards/FestivalCard";
import SectionHeader from "../common/SectionHeader";

import {
  FESTIVAL_FALLBACK,
  FESTIVAL_IMAGES,
  MONTHS,
} from "../../constants/festivalArt";
import { getFestivals, type Festival } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useRouter } from "expo-router";

function toCard(f: Festival) {
  return {
    id: f.id,
    name: f.name,
    state: f.isNational ? "Pan India" : f.stateName ?? "India",
    month: f.month ? MONTHS[f.month - 1] : "",
    date: "",
    description: f.description ?? "",
    image: { uri: FESTIVAL_IMAGES[f.name] ?? FESTIVAL_FALLBACK },
  };
}

/**
 * Vertical storytelling cards — full-width magazine-style spreads instead of
 * yet another horizontal strip.
 */
export default function FestivalSection() {
  const router = useRouter();

  const { data } = useApiQuery(
    (signal) => getFestivals({ limit: 3 }, signal),
    []
  );
  const items = (data?.items ?? []).map(toCard);

  return (
    <>
      <SectionHeader
        title="Upcoming Festivals"
        showViewAll
        onPress={() => router.push("/(tabs)/festivals" as any)}
      />

      <View style={styles.list}>
        {items.map((item) => (
          <FestivalCard key={item.id} item={item} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    marginHorizontal: 20,
  },
});
