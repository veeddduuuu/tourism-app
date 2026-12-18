import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";

export interface ChipOption<T> {
  value: T;
  label: string;
  /** Fuller wording for screen readers, e.g. "4 stars and up" for "4+". */
  accessibilityLabel?: string;
}

interface ChipGroupProps<T> {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Single-choice filter (radio group). Chips wrap instead of scrolling so large text still fits. */
export function ChipGroup<T extends string | number | null>({
  label,
  options,
  value,
  onChange,
}: ChipGroupProps<T>) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{label}</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <PressableScale
              key={String(option.value)}
              style={[styles.chip, checked && styles.chipOn]}
              onPress={() => onChange(option.value)}
              haptic={false}
              accessibilityRole="radio"
              accessibilityLabel={option.accessibilityLabel ?? option.label}
              accessibilityState={{ checked }}
            >
              <Text style={[styles.chipText, checked && styles.chipTextOn]}>{option.label}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

interface ToggleChipProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** On/off filter such as "Open now". */
export function ToggleChip({ label, value, onChange }: ToggleChipProps) {
  return (
    <PressableScale
      style={[styles.chip, styles.toggle, value && styles.chipOn]}
      onPress={() => onChange(!value)}
      haptic={false}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
    >
      {value ? <Check color={COLORS.background} size={16} /> : null}
      <Text style={[styles.chipText, value && styles.chipTextOn]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: SPACING.xs + 2,
  },
  groupLabel: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  chip: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingHorizontal: SPACING.md - 2,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  toggle: {
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: SPACING.xs,
  },
  chipText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  chipTextOn: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
  },
});
