import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Hotel, UtensilsCrossed } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import type { ListingKind } from "../../services/contracts";

const OPTIONS: { value: ListingKind; label: string; Icon: typeof Hotel }[] = [
  { value: "hotels", label: "Hotels", Icon: Hotel },
  { value: "restaurants", label: "Restaurants", Icon: UtensilsCrossed },
];

interface Props {
  value: ListingKind;
  onChange: (kind: ListingKind) => void;
}

/** Hotels / Restaurants segmented control, exposed to screen readers as tabs. */
export default function KindTabs({ value, onChange }: Props) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {OPTIONS.map(({ value: kind, label, Icon }) => {
        const selected = kind === value;
        return (
          <View key={kind} style={styles.cell}>
            <PressableScale
              style={[styles.segment, selected && styles.segmentOn]}
              onPress={() => onChange(kind)}
              haptic={false}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
            >
              <Icon color={selected ? COLORS.background : COLORS.subtitle} size={18} />
              <Text style={[styles.label, selected && styles.labelOn]}>{label}</Text>
            </PressableScale>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    gap: SPACING.xs,
    padding: SPACING.xs,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  cell: {
    flex: 1,
  },
  segment: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs + 2,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
  },
  segmentOn: {
    backgroundColor: COLORS.primary,
  },
  label: {
    flexShrink: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  labelOn: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
  },
});
