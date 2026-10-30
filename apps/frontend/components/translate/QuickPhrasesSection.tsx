import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { WifiOff } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import type { QuickPhrase } from "../../constants/quickPhrases";

interface Props {
  phrases: readonly QuickPhrase[];
  /** Phrase currently shown in the result card, if any. */
  activeId: string | null;
  onSelect: (phrase: QuickPhrase) => void;
}

/** Bundled English → Hindi phrases; selecting one never touches the network. */
export default function QuickPhrasesSection({ phrases, activeId, onSelect }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <WifiOff color={COLORS.accent} size={18} />
        <Text style={styles.heading} accessibilityRole="header">
          Quick phrases (offline, Hindi)
        </Text>
      </View>
      <Text style={styles.caption}>
        Stored on your phone, so they work without internet. Tap one to show and
        play it in Hindi.
      </Text>

      <View style={styles.list}>
        {phrases.map((phrase) => {
          const active = phrase.id === activeId;
          return (
            <PressableScale
              key={phrase.id}
              style={[styles.row, active && styles.rowActive]}
              onPress={() => onSelect(phrase)}
              accessibilityRole="button"
              accessibilityLabel={`${phrase.en}. In Hindi: ${phrase.translit}`}
              accessibilityHint="Shows this phrase in Hindi in the translation card"
              accessibilityState={{ selected: active }}
            >
              <Text style={styles.en}>{phrase.en}</Text>
              <Text style={styles.hi}>{phrase.hi}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: SPACING.xl,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  heading: {
    flex: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.heading,
  },
  caption: {
    marginTop: SPACING.xs,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption + 1,
    lineHeight: 20,
  },
  list: {
    marginTop: SPACING.md,
    gap: SPACING.sm,
  },
  row: {
    minHeight: TOUCH_TARGET + SPACING.md,
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + SPACING.xs,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: COLORS.card,
    gap: 2,
  },
  rowActive: {
    borderColor: COLORS.primary,
  },
  en: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  // System font: the brand sans has no Devanagari glyphs.
  hi: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
  },
});
