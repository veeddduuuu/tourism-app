import { editorialStyles } from "../../constants/editorialStyles";
import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { ApiError } from "../../services/http";

/** Deeper saffron so white label text passes WCAG AA (≈5.2:1). */
export const CTA_BACKGROUND = COLORS.primaryStrong;

/** Plain-language text for a failed request; quotes the request id on 5xx. */
export function apiErrorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.isNetworkError) {
      return "You seem to be offline. Check your connection and try again.";
    }
    if (err.isTimeout) return "The server took too long to answer. Please try again.";
    if (err.status === 401) return "Your session has expired. Please sign in again.";
    if (err.status === 429) return err.message;
    if (err.status >= 500 && err.requestId) return `${fallback} (ref ${err.requestId})`;
  }
  return fallback;
}

interface Props {
  title: string;
  body?: string;
  loading?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Loading / empty / error block shared by the festival and passport screens.
 * The action button is the retry (error) or the way out (empty).
 */
export default function StatusMessage({ title, body, loading, actionLabel, onAction }: Props) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      {loading ? (
        <ActivityIndicator
          color={COLORS.primary}
          style={styles.spinner}
          accessibilityLabel={title}
        />
      ) : null}

      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}

      {actionLabel && onAction ? (
        <PressableScale
          style={styles.cta}
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={styles.ctaText}>{actionLabel}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.md,
  },
  spinner: {
    marginBottom: SPACING.md,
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
    marginTop: SPACING.sm,
    textAlign: "center",
  },
  cta: {
    marginTop: SPACING.md + 2,
    minHeight: TOUCH_TARGET,
    minWidth: 120,
    paddingHorizontal: SPACING.lg - 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CTA_BACKGROUND,
  },
  ctaText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
});
