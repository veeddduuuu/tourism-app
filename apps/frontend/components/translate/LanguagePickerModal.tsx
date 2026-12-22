import { useAppLanguage } from "../../providers/AppLanguageProvider";
import React, { useMemo, useState } from "react";
import { FlatList, Modal, StyleSheet, Text, View } from "react-native";
import { Pressable, TextInput } from "../common/EditorialControls";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { Check, Search, X } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import type { TranslationLanguage } from "../../services/endpoints";

interface Props {
  visible: boolean;
  /** e.g. "Translate from". */
  title: string;
  languages: readonly TranslationLanguage[];
  selected: string;
  allowAutoDetect?: boolean;
  onSelect: (code: string) => void;
  onClose: () => void;
}

/** Searchable bottom-sheet list of English + 22 scheduled Indian languages. */
export default function LanguagePickerModal({
  visible,
  title,
  languages,
  selected,
  allowAutoDetect = false,
  onSelect,
  onClose,
}: Props) {
  const { t, direction } = useAppLanguage();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const base = allowAutoDetect ? [{ code: "auto", name: t("detectLanguage"), nativeName: "" }, ...languages] : [...languages];
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.nativeName?.toLowerCase().includes(q) ?? false)
    );
  }, [allowAutoDetect, languages, query, t]);

  const handleClose = () => {
    setQuery("");
    onClose();
  };

  const handleSelect = (code: string) => {
    setQuery("");
    onSelect(code);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? "none" : "slide"}
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessible={false}
          importantForAccessibility="no"
        />

        <View
          style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.md, direction }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <PressableScale
              style={styles.close}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t("closeLanguages")}
            >
              <X color={COLORS.text} size={22} />
            </PressableScale>
          </View>

          <View style={styles.searchWrap}>
            <Search color={COLORS.subtitle} size={18} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t("searchLanguages")}
              placeholderTextColor={COLORS.subtitle}
              accessibilityLabel={t("searchLanguages")}
              autoCorrect={false}
            />
            {query.length > 0 ? (
              <PressableScale
                style={styles.clearSearch}
                onPress={() => setQuery("")}
                accessibilityRole="button"
                accessibilityLabel={t("clearLanguageSearch")}
              >
                <X color={COLORS.subtitle} size={16} />
              </PressableScale>
            ) : null}
          </View>

          <FlatList
            data={items}
            keyExtractor={(item) => item.code}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const isSelected = item.code === selected;
              const showNative = item.nativeName && item.nativeName !== item.name;
              return (
                <PressableScale
                  style={[styles.row, isSelected && styles.rowSelected]}
                  onPress={() => handleSelect(item.code)}
                  accessibilityRole="button"
                  accessibilityLabel={showNative ? `${item.name}, ${item.nativeName}` : item.name}
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.rowLabels}>
                    <Text style={[styles.rowText, isSelected && styles.rowTextSelected]}>
                      {item.name}
                    </Text>
                    {showNative ? (
                      <Text style={styles.nativeText}>{item.nativeName}</Text>
                    ) : null}
                  </View>
                  {isSelected ? <Check color={COLORS.primary} size={20} /> : null}
                </PressableScale>
              );
            }}
            ListEmptyComponent={
              <Text style={styles.empty}>No languages match “{query}”.</Text>
            }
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
    maxHeight: "82%",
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
    backgroundColor: COLORS.surface,
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    fontFamily: FONT_FAMILY.displayBold,
  },
  close: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.sm + SPACING.xs,
    minHeight: TOUCH_TARGET,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: COLORS.background,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    paddingVertical: SPACING.xs,
  },
  clearSearch: {
    minWidth: 32,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: SPACING.sm + SPACING.xs,
    paddingTop: SPACING.xs,
  },
  row: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 14,
  },
  rowSelected: {
    backgroundColor: COLORS.elevated,
  },
  rowLabels: {
    flex: 1,
    gap: 2,
  },
  rowText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.body + 1,
  },
  rowTextSelected: {
    fontFamily: FONT_FAMILY.sansBold,
  },
  nativeText: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.caption,
  },
  empty: {
    padding: SPACING.lg,
    textAlign: "center",
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
});
