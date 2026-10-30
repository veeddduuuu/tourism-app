import React from "react";
import { DimensionValue, StyleSheet, View } from "react-native";

import COLORS from "../../constants/colors";

interface Props {
  current: number;
  target: number;
  color?: string;
}

/**
 * Visual-only progress track. The parent row owns the accessible element
 * (role "progressbar" + accessibilityValue) so the screen reader hears the
 * title and the progress as one item.
 */
export default function ProgressBar({ current, target, color = COLORS.primary }: Props) {
  const max = Math.max(target, 1);
  const now = Math.min(Math.max(current, 0), max);
  const width: DimensionValue = `${(now / max) * 100}%`;

  return (
    <View
      style={styles.track}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.fill, { width, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  fill: {
    height: "100%",
    borderRadius: 4,
  },
});
