import React from "react";
import { StyleSheet, View } from "react-native";

import { QueryFeedback } from "../common/JourneyScreen";
import DestinationCard from "../cards/DestinationCard";
import SectionHeader from "../common/SectionHeader";

import { getPlaces, type Place } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useRouter } from "expo-router";
import { CURATED_BY_ID, CURATED_MEDIA, CURATED_PLACE_IDS } from "../../constants/curatedMedia";

function toCard(p: Place) {
  const curated = CURATED_BY_ID.get(p.id);
  return {
    id: p.id,
    title: p.name,
    state: p.stateName ?? 'India',
    rating: p.rating,
    price: p.entryFee == null ? '' : p.entryFee === 0 ? 'Free' : `₹${p.entryFee}`,
    image: curated?.image ?? (p.images[0] ? {uri:p.images[0]} : undefined),
    credit: curated ? `${curated.author} · ${curated.license}` : null,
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

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getPlaces({ ids: CURATED_PLACE_IDS, limit: CURATED_MEDIA.length }, signal),
    []
  );

  const items = CURATED_MEDIA.map(m => data?.items.find(p => p.id === m.id)).filter((p): p is Place => Boolean(p)).map(toCard);
  if (loading || error || items.length === 0) return <View style={{margin:20}}><QueryFeedback loading={loading} error={error} retry={refetch} empty="Featured destination coverage is expanding soon." /></View>;

  const [featured, ...rest] = items;

  return (
    <>
      <SectionHeader
        title="Featured Destinations"
        showViewAll
        onPress={() => router.push("/states" as never)}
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
