import { router } from "expo-router";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Clock3, Star } from "lucide-react-native";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";

interface Props {
  item: any;
}

/**
 * Full-width dark list card for the Food tab. Horizontal layout: image left,
 * content right — deliberately different from the destination grid so the
 * two lists don't feel like the same component twice.
 */
export default function FoodCard({ item }: Props) {
  const label = [
    item.name,
    item.category,
    item.stateName,
    item.prepTime ? `${item.prepTime} minutes` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <PressableScale
      style={styles.card}
      onPress={() => router.push(`/food/${item.id}` as any)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens the recipe"
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: item.image ?? item.imageUrl }} style={styles.image} />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {item.name}
        </Text>

        {item.category ? (
          <Text style={styles.category} numberOfLines={1}>
            {item.category}
          </Text>
        ) : null}

        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.bottom}>
          {item.rating ? (
            <View style={styles.rating}>
              <Star fill="#FFD43B" color="#FFD43B" size={13} />
              <Text style={styles.ratingText}>{item.rating}</Text>
            </View>
          ) : null}

          {item.prepTime ? (
            <View style={styles.time}>
              <Clock3 color={COLORS.primary} size={13} />
              <Text style={styles.timeText}>{item.prepTime} mins</Text>
            </View>
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },

  imageWrap: {
    width: 118,
    height: 118,
  },

  image: {
    width: "100%",
    height: "100%",
  },

  content: {
    flex: 1,
    padding: 14,
    justifyContent: "center",
  },

  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },

  category: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.small,
    marginTop: 3,
    textTransform: "capitalize",
  },

  description: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: 6,
  },

  bottom: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 14,
  },

  rating: {
    flexDirection: "row",
    alignItems: "center",
  },

  ratingText: {
    color: COLORS.white,
    marginLeft: 4,
    fontSize: FONT_SIZE.small,
    fontWeight: "700",
  },

  time: {
    flexDirection: "row",
    alignItems: "center",
  },

  timeText: {
    color: COLORS.subtitle,
    marginLeft: 4,
    fontSize: FONT_SIZE.small,
  },
});
