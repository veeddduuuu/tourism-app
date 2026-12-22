import { useAppLanguage } from "../../providers/AppLanguageProvider";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowLeftRight, ChevronDown } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";

interface Props {
  sourceName: string;
  targetName: string;
  /** False until the language list has loaded — pickers stay disabled. */
  pickersEnabled: boolean;
  onPickSource: () => void;
  onPickTarget: () => void;
  onSwap: () => void;
}

/** From / swap / To row above the input. */
export default function LanguageBar({
  sourceName,
  targetName,
  pickersEnabled,
  onPickSource,
  onPickTarget,
  onSwap,
}: Props) {
  const { t } = useAppLanguage();
  return (
    <View style={styles.row}>
      <LanguageButton
        caption={t("from")}
        name={sourceName}
        enabled={pickersEnabled}
        onPress={onPickSource}
      />

      <PressableScale
        style={styles.swap}
        onPress={onSwap}
        accessibilityRole="button"
        accessibilityLabel={t("swapLanguages")}
      >
        <ArrowLeftRight color={COLORS.text} size={20} />
      </PressableScale>

      <LanguageButton
        caption={t("to")}
        name={targetName}
        enabled={pickersEnabled}
        onPress={onPickTarget}
      />
    </View>
  );
}

function LanguageButton({
  caption,
  name,
  enabled,
  onPress,
}: {
  caption: string;
  name: string;
  enabled: boolean;
  onPress: () => void;
}) {
  const { t } = useAppLanguage();
  return (
    <View style={styles.flex}>
      <PressableScale
        style={[styles.picker, !enabled && styles.pickerDisabled]}
        onPress={onPress}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityLabel={`${caption}: ${name}`}
        accessibilityHint={t("languageList")}
        accessibilityState={{ disabled: !enabled }}
      >
        <View style={styles.flex}>
          <Text style={styles.caption}>{caption}</Text>
          <Text style={styles.name}>{name}</Text>
        </View>
        <ChevronDown color={COLORS.subtitle} size={18} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  flex: {
    flex: 1,
  },
  picker: {
    minHeight: TOUCH_TARGET + SPACING.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm + SPACING.xs,
    paddingVertical: SPACING.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: COLORS.card,
  },
  pickerDisabled: {
    opacity: 0.6,
  },
  caption: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  name: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  swap: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.elevated,
  },
});
