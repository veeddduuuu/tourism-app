import React from "react";
import { FlatList } from "react-native";

import FoodCircleCard from "../cards/FoodCircleCard";
import { QueryFeedback } from "../common/JourneyScreen";
import SectionHeader from "../common/SectionHeader";

import { getFoods, type Food } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useRouter } from "expo-router";

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=1200";

function toCircle(f: Food) {
  return {
    id: f.id,
    title: f.name,
    state: f.stateName ?? "",
    image: f.imageUrl ?? PLACEHOLDER_IMAGE,
  };
}

/**
 * Circular food thumbnails — a totally different rhythm from the grid above
 * and the story cards below, so the page reads as designed sections rather
 * than five identical carousels.
 */
export default function PopularFoods() {
  const router = useRouter();

  const { data, loading, error, refetch } = useApiQuery((signal) => getFoods({ limit: 12 }, signal), []);
  const items = (data?.items ?? []).map(toCircle);

  return (
    <>
      <SectionHeader
        title="Taste of India"
        showViewAll
        onPress={() => router.push("/(tabs)/food" as any)}
      />

      <QueryFeedback loading={loading} error={error} retry={refetch} empty={!items.length ? "Food coverage is expanding soon." : undefined} />
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <FoodCircleCard item={item} />}
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingVertical: 4,
          alignItems: "flex-start",
        }}
      />
    </>
  );
}
