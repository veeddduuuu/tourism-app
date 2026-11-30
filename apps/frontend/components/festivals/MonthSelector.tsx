import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import PressableScale from "../common/PressableScale";
import { CTA_BACKGROUND } from "./StatusMessage";
import COLORS from "../../constants/colors";
import { MONTHS } from "../../constants/festivalArt";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";

interface Props {
  /** 1–12, or null for "All". */
  value: number | null;
  onChange: (month: number | null) => void;
}

interface Option {
  value: number | null;
  short: string;
  long: string;
}

const OPTIONS: Option[] = [
  { value: null, short: "All", long: "All months" },
  ...MONTHS.map((m, i) => ({ value: i + 1, short: m.slice(0, 3), long: m })),
];

const keyOf = (v: number | null) => (v === null ? "all" : String(v));

/**
 * Horizontal month strip for the festival calendar. Short names on screen,
 * full names for screen readers; the current calendar month carries a dot.
 * Scrolls the selected chip into view on first layout and on change.
 */
export default function MonthSelector({ value, onChange }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const [measured, setMeasured] = useState(false);
  // Jump without animation the first time, glide on later changes.
  const animate = useRef(false);
  const thisMonth = new Date().getMonth() + 1;

  useEffect(() => {
    const x = offsets.current[keyOf(value)];
    if (x === undefined) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, x - SPACING.lg), animated: animate.current });
    animate.current = true;
  }, [value, measured]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {OPTIONS.map((opt) => {
        const selected = opt.value === value;
        const isNow = opt.value === thisMonth;
        const k = keyOf(opt.value);

        return (
          <View
            key={k}
            onLayout={(e) => {
              offsets.current[k] = e.nativeEvent.layout.x;
              if (selected && !measured) setMeasured(true);
            }}
          >
            <PressableScale
              haptic={false}
              style={[styles.chip, selected && styles.chipSelected]}
              onPress={() => onChange(opt.value)}
              accessibilityRole="button"
              accessibilityLabel={isNow ? `${opt.long}, this month` : opt.long}
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {opt.short}
              </Text>
              {isNow ? (
                <View style={[styles.nowDot, selected && styles.nowDotSelected]} />
              ) : null}
            </PressableScale>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  chip: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET + 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  chipSelected: {
    backgroundColor: CTA_BACKGROUND,
    borderColor: CTA_BACKGROUND,
  },
  chipText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  chipTextSelected: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
  },
  nowDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 3,
    backgroundColor: COLORS.gold,
  },
  nowDotSelected: {
    backgroundColor: COLORS.white,
  },
});
