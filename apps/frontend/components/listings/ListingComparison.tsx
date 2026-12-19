import React from "react";
import { StyleSheet, Text, View } from "react-native";

import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { buildComparisonEntries } from "../../lib/listingsModel";
import type { Listing, ListingKind } from "../../services/contracts";
import PressableScale from "../common/PressableScale";

interface Props {
  selected: Listing[];
  kind: ListingKind;
  providerName: string;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export default function ListingComparison({
  selected,
  kind,
  providerName,
  onRemove,
  onClear,
}: Props) {
  if (!selected.length) return null;

  if (selected.length === 1) {
    return (
      <View style={styles.panel} accessibilityLiveRegion="polite">
        <View style={styles.topRow}>
          <Text style={styles.title}>Compare nearby {kind === "hotels" ? "stays" : "restaurants"} (1/3)</Text>
          <PressableScale style={styles.clearBtn} onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear comparison">
            <Text style={styles.clearText}>Clear</Text>
          </PressableScale>
        </View>
        <Text style={styles.body}>
          Selected {selected[0].name}. Pick 1 or 2 more results to compare distance, prices, hours and location side by side.
        </Text>
      </View>
    );
  }

  const rows = buildComparisonEntries(selected, kind, providerName);

  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      <View style={styles.topRow}>
        <Text accessibilityRole="header" style={styles.title}>
          Comparing {rows.length} {kind === "hotels" ? "stays" : "restaurants"}
        </Text>
        <PressableScale style={styles.clearBtn} onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear comparison">
          <Text style={styles.clearText}>Clear all</Text>
        </PressableScale>
      </View>
      <Text style={styles.note}>
        Missing prices, ratings or hours mean the provider did not supply them — no live availability is implied.
      </Text>

      <View style={styles.columns}>
        {rows.map((entry) => (
          <View key={entry.id} style={styles.col}>
            <Text style={styles.colTitle}>{entry.name}</Text>
            <Text style={styles.rowText}>Distance · {entry.distance}</Text>
            <Text style={styles.rowText}>Price · {entry.price}</Text>
            <Text style={styles.rowText}>Rating · {entry.rating}</Text>
            <Text style={styles.rowText}>Hours · {entry.hours}</Text>
            <Text style={styles.rowText}>Fit · {entry.overnightNote}</Text>
            <Text style={styles.rowText}>Address · {entry.address}</Text>
            <Text style={styles.smallText}>Source · {entry.provider}</Text>
            <PressableScale
              style={styles.removeBtn}
              onPress={() => onRemove(entry.id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${entry.name} from comparison`}
            >
              <Text style={styles.removeText}>Remove</Text>
            </PressableScale>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: SPACING.md,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    gap: SPACING.sm,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.subHeading,
  },
  body: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
    lineHeight: 18,
  },
  clearBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 2,
    justifyContent: "center",
  },
  clearText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
  },
  columns: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  col: {
    flexGrow: 1,
    flexBasis: 220,
    padding: SPACING.sm + 4,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    gap: 4,
  },
  colTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    marginBottom: 4,
  },
  rowText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 18,
  },
  smallText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
    marginTop: 2,
  },
  removeBtn: {
    marginTop: SPACING.xs,
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  removeText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
});
