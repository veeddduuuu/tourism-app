import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";

interface Props {
  item: {
    id: string | number;
    title: string;
    state?: string;
    rating?: string | number;
    duration?: string;
    difficulty?: string;
    image: string;
  };
}

/**
 * Circular food thumbnail — the "tapas" rhythm of the food row.
 * A ringed circle image with the dish name curved under it, deliberately
 * different from every rectangular card on the home screen.
 */
export default function FoodCircleCard({ item }: Props) {
  return (
    <PressableScale
      style={styles.container}
      scaleTo={0.92}
      onPress={() => router.push(`/food/${item.id}` as any)}
    >
      <View style={styles.ring}>
        <Image source={{ uri: item.image }} style={styles.image} />

        <LinearGradient
          colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.55)"]}
          style={styles.scrim}
        />

        {item.rating ? (
          <View style={styles.rating}>
            <Text style={styles.ratingText}>★ {item.rating}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {item.title}
      </Text>

      {item.state ? (
        <Text style={styles.state} numberOfLines={1}>
          {item.state}
        </Text>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 118,
    alignItems: "center",
    marginRight: 16,
  },

  ring: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: COLORS.primary,
    padding: 3,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },

  image: {
    width: "100%",
    height: "100%",
    borderRadius: 45,
  },

  scrim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 45,
  },

  rating: {
    position: "absolute",
    bottom: 4,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },

  ratingText: {
    color: "#FFD43B",
    fontSize: 11,
    fontWeight: "700",
  },

  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.small,
    marginTop: 10,
    textAlign: "center",
  },

  state: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.tiny,
    marginTop: 2,
    textAlign: "center",
  },
});
