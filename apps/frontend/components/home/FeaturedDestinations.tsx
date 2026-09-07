import React from "react";
import { StyleSheet, View } from "react-native";

import DestinationCard from "../cards/DestinationCard";
import SectionHeader from "../common/SectionHeader";

import { getPlaces, type Place } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useRouter } from "expo-router";

// Fallback artwork if a place has no image.
const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1200";

function toCard(p: Place) {
  return {
    id: p.id,
    title: p.name,
    state: p.stateName ?? "India",
    rating: p.rating ?? 0,
    price: p.entryFee == null ? "" : p.entryFee === 0 ? "Free" : `₹${p.entryFee}`,
    image: p.images[0] ?? PLACEHOLDER_IMAGE,
  };
}

/**
 * Asymmetric destination grid — kills the carousel monotony:
 *  - the first place is a full-width, tall "featured" tile;
 *  - the rest flow in two columns, with the right column offset downward
 *    for a staggered masonry feel.
 */
export default function FeaturedDestinations() {
  const router = useRouter();

  const { data } = useApiQuery(
    (signal) => getPlaces({ limit: 20 }, signal),
    []
  );

  const items = (data?.items ?? []).slice(0, 7).map(toCard);
  if (items.length === 0) return null;

  const [featured, ...rest] = items;

  return (
    <>
      <SectionHeader
        title="Featured Destinations"
        showViewAll
        onPress={() => router.push("/state-selector" as any)}
      />

      <View style={styles.container}>
        <DestinationCard item={featured} variant="featured" />

        <View style={styles.columns}>
          {/* Left column */}
          <View style={styles.column}>
            {rest
              .filter((_, i) => i % 2 === 0)
              .map((item) => (
                <DestinationCard key={item.id} item={item} />
              ))}
          </View>

          {/* Right column — offset downward for the staggered rhythm */}
          <View style={[styles.column, styles.columnOffset]}>
            {rest
              .filter((_, i) => i % 2 === 1)
              .map((item) => (
                <DestinationCard key={item.id} item={item} />
              ))}
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
  },

  columns: {
    flexDirection: "row",
    marginTop: 16,
    gap: 14,
  },

  column: {
    flex: 1,
    gap: 14,
  },

  columnOffset: {
    marginTop: 28,
  },
});
