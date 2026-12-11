import { editorialStyles } from "../../constants/editorialStyles";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TextInput } from "../common/EditorialControls";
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
  const [query, setQuery] = useState('');
  const matches = phrases.filter(phrase => `${phrase.en} ${phrase.hi} ${phrase.translit}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <WifiOff color={COLORS.accent} size={18} />
        <Text style={styles.heading} accessibilityRole="header">
          Quick phrases (offline, Hindi)
        </Text>
      </View>
      <Text style={styles.caption}>
        Bundled English–Hindi phrases, with Latin reading aids. They work in an
        already-open app without the API. Tap to show a phrase; audio needs an
        available Hindi device voice. Independent language review remains pending.
      </Text>
      <TextInput accessibilityLabel="Search offline phrases" value={query} onChangeText={setQuery} placeholder="Search English, Hindi or reading aid" placeholderTextColor={COLORS.subtitle} style={styles.search} />
      <Text style={styles.caption} accessibilityLiveRegion="polite">{matches.length} of {phrases.length} bundled phrases</Text>
      {!matches.length ? <Text style={styles.caption}>No phrases match. Try another word or clear the search.</Text> : null}

      <View style={styles.list}>
        {matches.map((phrase) => {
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
              <Text style={styles.caption}>{phrase.translit}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: { color: COLORS.text, borderWidth: 1, borderColor: COLORS.borderSoft, borderRadius: 12, padding: 14, minHeight: 48, fontSize: 16, marginTop: 12 },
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
    fontSize: FONT_SIZE.heading,
    ...editorialStyles.title,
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
