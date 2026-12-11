import { editorialStyles } from "../../constants/editorialStyles";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Hourglass, TriangleAlert } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";

export interface PanelAction {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}

export interface StatusPanelProps {
  /** `info` is a calm, non-error state (coming soon, please wait); `error` is a failure. */
  tone: "info" | "error";
  title: string;
  body?: string;
  /** Small print, e.g. the request id to quote when reporting a failure. */
  footnote?: string;
  action?: PanelAction;
}

/** Empty, waiting and error states for the listings results area. */
export default function StatusPanel({ tone, title, body, footnote, action }: StatusPanelProps) {
  const isError = tone === "error";
  return (
    <View
      style={styles.panel}
      accessibilityRole={isError ? "alert" : undefined}
      accessibilityLiveRegion="polite"
    >
      {isError ? (
        <TriangleAlert color={COLORS.warning} size={26} />
      ) : (
        <Hourglass color={COLORS.gold} size={26} />
      )}
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {action ? (
        <PressableScale
          style={styles.btn}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
        >
          <Text style={styles.btnText}>{action.label}</Text>
        </PressableScale>
      ) : null}
      {footnote ? <Text style={styles.footnote}>{footnote}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignItems: "center",
    gap: SPACING.sm,
    padding: SPACING.lg,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.subHeading,
    textAlign: "center",
    ...editorialStyles.title,
  },
  body: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    textAlign: "center",
  },
  btn: {
    marginTop: SPACING.xs,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
  },
  btnText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  footnote: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
    textAlign: "center",
  },
});
