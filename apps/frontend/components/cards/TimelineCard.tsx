import { router } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";

interface Props {
  item: {
    id: string | number;
    year: string;
    title: string;
    description: string;
    /** Whether the vertical rail continues below this entry. */
    isLast?: boolean;
  };
}

/**
 * Timeline entry for the "Journey Through History" section. A vertical rail
 * on the left with a glowing year node connects entries — reads as a story
 * flowing down the page, not a horizontal strip of identical cards.
 */
export default function TimelineCard({ item }: Props) {
  return (
    <PressableScale
      style={styles.row}
      onPress={() => router.push(`/history/${item.id}` as any)}
      accessibilityRole="button"
      accessibilityLabel={[item.year, item.title].filter(Boolean).join(", ")}
      accessibilityHint="Opens this event"
    >
      {/* Left rail */}
      <View style={styles.rail}>
        <LinearGradient
          colors={COLORS.gradients.heritage}
          style={styles.node}
        />

        {!item.isLast && <View style={styles.line} />}
      </View>

      {/* Content */}
      <View style={styles.card}>
        {item.year ? (
          <View style={styles.yearBadge}>
            <Text style={styles.year}>{item.year}</Text>
          </View>
        ) : null}

        <Text style={[styles.title, !item.year && styles.titleFirst]} numberOfLines={2}>
          {item.title}
        </Text>

        {item.description ? (
          <Text style={styles.description} numberOfLines={3}>
            {item.description}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    marginBottom: 4,
  },

  rail: {
    width: 26,
    alignItems: "center",
  },

  node: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginTop: 20,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },

  line: {
    flex: 1,
    width: 2,
    backgroundColor: "rgba(255,183,3,0.22)",
    marginVertical: 4,
  },

  card: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    marginLeft: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },

  yearBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,183,3,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,183,3,0.25)",
  },

  year: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.small,
    letterSpacing: 0.5,
  },

  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.subHeading,
    marginTop: 12,
    lineHeight: 26,
  },

  titleFirst: {
    marginTop: 0,
  },

  description: {
    color: COLORS.subtitle,
    marginTop: 8,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
  },
});
