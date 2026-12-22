import { LANGUAGE_REGISTRY } from "@aaroh/shared";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import Button from "../common/Button";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import catalogs from "./catalogs.json";

const pickerCopy: Record<string, { chooseLanguage: string; continue: string }> = catalogs;

export default function LanguageSelection({ initial, onConfirm, onCancel, firstLaunch, copy }: {
  initial?: string;
  onConfirm: (code: string) => Promise<void>;
  onCancel?: () => void;
  firstLaunch?: boolean;
  copy?: { title: string; confirm: string };
}) {
  const [selected, setSelected] = useState(initial);
  const [saving, setSaving] = useState(false);
  const preview = pickerCopy[selected ?? "en"];

  async function confirm() {
    if (!selected || saving) return;
    setSaving(true);
    try {
      await onConfirm(selected);
    } finally {
      setSaving(false);
    }
  }
  return <SafeAreaView style={styles.screen}>
    <View style={styles.content}>
      <Text style={styles.brand}>Aaroh</Text>
      <Text accessibilityRole="header" style={styles.title}>{copy?.title ?? preview.chooseLanguage}</Text>
      <Text style={styles.note}>This changes the app’s navigation labels. Some screens are still in English.</Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.rows}>
        {LANGUAGE_REGISTRY.map((language) => {
          const checked = selected === language.code;
          return <PressableScale key={language.code} accessibilityRole="radio"
            accessibilityState={{ checked, disabled: saving }} accessibilityLabel={language.name} disabled={saving}
            style={[styles.row, checked && styles.selected]} onPress={() => setSelected(language.code)}>
            <View style={styles.name}>
              <Text style={[styles.nativeName, { writingDirection: language.direction }]}>{language.nativeName}</Text>
              {language.code !== "en" && <Text style={styles.note}>{language.name}</Text>}
            </View>
            {checked && <Check size={22} color={G.action} />}
          </PressableScale>;
        })}
      </ScrollView>
      {saving && <ActivityIndicator color={G.action} accessibilityLabel="Saving language" />}
      <Button title={copy?.confirm ?? (firstLaunch ? preview.continue : "Save language")}
        disabled={!selected || saving} onPress={() => void confirm()} />
      {onCancel && <Button title="Back" variant="secondary" disabled={saving} onPress={onCancel} />}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  content: { flex: 1, width: "100%", maxWidth: 620, alignSelf: "center", padding: 20, gap: 12 },
  brand: { color: G.action, fontSize: 16, fontWeight: "700" },
  title: { color: G.text, fontSize: 28, fontWeight: "700" },
  note: { color: G.secondary, fontSize: 14 },
  list: { flex: 1 },
  rows: { gap: 6 },
  row: {
    minHeight: 56, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12,
    borderWidth: 1, borderColor: G.line, backgroundColor: G.surface,
    flexDirection: "row", alignItems: "center", gap: 12,
  },
  selected: { borderColor: G.action, backgroundColor: G.subtle },
  name: { flex: 1 },
  nativeName: { color: G.text, fontSize: 17, fontWeight: "600", textAlign: "left" },
});
