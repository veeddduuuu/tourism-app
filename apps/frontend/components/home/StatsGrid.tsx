import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { STATS } from "../../constants/homeData";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import GlassCard from "../common/GlassCard";

export default function StatsGrid() {
  return (
    <View style={styles.container}>
      {STATS.map((item) => (
        <GlassCard key={item.id} style={styles.card}>
          <LinearGradient
            colors={[item.color + "33", item.color + "0D"]}
            style={styles.circle}
          />

          <Text style={[styles.number, { color: item.color }]}>
            {item.number}
          </Text>

          <Text style={styles.title}>{item.title}</Text>
        </GlassCard>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    marginTop: 25,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  card: {
    width: "48%",
    paddingVertical: 25,
    alignItems: "center",
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },

  circle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginBottom: 14,
  },

  number: {
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: 28,
  },

  title: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    marginTop: 8,
    fontSize: FONT_SIZE.caption,
  },
});
