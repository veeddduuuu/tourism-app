import { editorialStyles } from "../../constants/editorialStyles";
import React from "react";
import { FlatList, Modal, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../common/EditorialControls";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { Check, X } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import type { TranslationLanguage } from "../../services/endpoints";

interface Props {
  visible: boolean;
  /** e.g. "Translate from". */
  title: string;
  languages: readonly TranslationLanguage[];
  selected: string;
  onSelect: (code: string) => void;
  onClose: () => void;
}

/** Bottom-sheet list of Bhashini languages, built on RN's Modal (no new deps). */
export default function LanguagePickerModal({
  visible,
  title,
  languages,
  selected,
  onSelect,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? "none" : "slide"}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        {/* Tap outside the sheet to close; screen readers use the Close button. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
          importantForAccessibility="no"
        />

        <View
          style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.md }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <PressableScale
              style={styles.close}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close language list"
            >
              <X color={COLORS.text} size={22} />
            </PressableScale>
          </View>

          <FlatList
            data={languages}
            keyExtractor={(item) => item.code}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isSelected = item.code === selected;
              return (
                <PressableScale
                  style={[styles.row, isSelected && styles.rowSelected]}
                  onPress={() => onSelect(item.code)}
                  accessibilityRole="button"
                  accessibilityLabel={item.name}
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.rowText, isSelected && styles.rowTextSelected]}>
                    {item.name}
                  </Text>
                  {isSelected ? <Check color={COLORS.primary} size={20} /> : null}
                </PressableScale>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  sheet: {
    maxHeight: "80%",
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    paddingTop: SPACING.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: SPACING.sm,
    ...editorialStyles.topFrame,
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    ...editorialStyles.title,
  },
  close: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: SPACING.sm + SPACING.xs,
    paddingTop: SPACING.sm,
  },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + SPACING.xs,
    borderRadius: 14,
  },
  rowSelected: {
    backgroundColor: COLORS.elevated,
  },
  rowText: {
    flex: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.body + 1,
  },
  // Cream, not saffron: saffron on the elevated fill is below 4.5:1.
  rowTextSelected: {
    fontFamily: FONT_FAMILY.sansBold,
  },
});
