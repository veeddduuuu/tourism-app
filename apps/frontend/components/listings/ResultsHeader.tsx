import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Clock, TriangleAlert } from "lucide-react-native";

import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING from "../../constants/spacing";
import type { Label } from "./format";

interface Props {
  /** "12 hotels" */
  countText: string;
  /** Provider terms text; must always be shown next to results. */
  attribution: string;
  freshness: Label;
  stale: boolean;
}

/** Result count, freshness ("Updated 12 min ago"), stale label and provider attribution. */
export default function ResultsHeader({ countText, attribution, freshness, stale }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.count} accessibilityRole="header">
        {countText}
      </Text>
      <View style={styles.row}>
        <View style={styles.item} accessible accessibilityLabel={freshness.spoken}>
          <Clock color={COLORS.subtitle} size={14} />
          <Text style={styles.fresh}>{freshness.text}</Text>
        </View>
        {stale ? (
          <View style={styles.stale} accessible accessibilityLabel="May be out of date">
            <TriangleAlert color={COLORS.background} size={14} />
            <Text style={styles.staleText}>May be out of date</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.attribution}>{attribution}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.xs + 2,
  },
  count: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING.sm,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  fresh: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  stale: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: COLORS.warning,
  },
  staleText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.small,
  },
  attribution: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
});
