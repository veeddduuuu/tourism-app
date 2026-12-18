import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { CircleAlert, Info } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";

interface Action {
  label: string;
  onPress: () => void;
  accessibilityHint?: string;
}

interface Props {
  tone: "loading" | "error" | "empty";
  message: string;
  /** Secondary line, e.g. a request id to quote. */
  detail?: string | null;
  action?: Action | null;
}

/**
 * One block for the loading / empty / error states every network-backed area
 * of the Translate tab needs (spec §11.1). Errors are announced politely.
 */
export default function StatusMessage({ tone, message, detail, action }: Props) {
  return (
    <View
      style={styles.container}
      accessibilityLiveRegion={tone === "error" ? "polite" : "none"}
    >
      <View style={styles.row}>
        {tone === "loading" ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : tone === "error" ? (
          <CircleAlert color={COLORS.error} size={20} />
        ) : (
          <Info color={COLORS.subtitle} size={20} />
        )}
        <Text style={styles.message}>{message}</Text>
      </View>

      {detail ? <Text style={styles.detail}>{detail}</Text> : null}

      {action ? (
        <PressableScale
          style={styles.action}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          accessibilityHint={action.accessibilityHint}
        >
          <Text style={styles.actionText}>{action.label}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + SPACING.xs,
  },
  message: {
    flex: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  detail: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  action: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: SPACING.md + SPACING.xs,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  actionText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
});
