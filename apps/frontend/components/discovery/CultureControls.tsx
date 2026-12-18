import { useState, type ReactNode } from "react";
import { Image, Modal, ScrollView, StyleSheet, View, type ImageSourcePropType } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { matchesRegion } from "../../lib/regions";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { RegionFilter } from "./Regions";

export function Choice({ label, selected, onPress, children }: {
  label: string; selected: boolean; onPress: () => void; children: ReactNode;
}) {
  return <PressableScale accessibilityLabel={label} accessibilityState={{ selected }} aria-pressed={selected}
    onPress={onPress} style={[styles.choice, selected && { backgroundColor: G.action }]}>
    <Text style={[styles.label, selected && { color: G.inverse }]}>{children}</Text>
  </PressableScale>;
}

export function RegionPicker({ names, value, change, retry }: {
  names: string[]; value: string | null; change: (name: string | null) => void; retry?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const matches = names.filter(name => matchesRegion(name, query));
  function close() {
    setOpen(false);
    setQuery("");
  }
  function select(next: string | null) {
    change(next);
    close();
  }
  return <>
    <Action title={value ? `Region · ${value}` : "Choose region"} onPress={() => setOpen(true)} />
    <Modal visible={open} transparent onRequestClose={close}>
      <SafeAreaView style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
            contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Action title="Close regions" onPress={close} />
            <RegionFilter label="Find a state or territory" value={query} change={setQuery}
              hint="Choose a region to narrow the list. Select All states to remove this filter." />
            <Choice label="All states" selected={!value} onPress={() => select(null)}>All states</Choice>
            {matches.map(name => <Choice key={name} label={`State: ${name}`} selected={name === value}
              onPress={() => select(name)}>{name}</Choice>)}
            {retry ? <Action title="Retry loading regions" onPress={retry} /> :
              !matches.length && <Text style={s.body}>{query ? "No matching regions." : "No regions available."}</Text>}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  </>;
}

export function CulturePhoto({ source, label }: { source?: ImageSourcePropType; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!source || failed) return null;
  return <View style={styles.photo}>
    <Image source={source} accessibilityLabel={label} resizeMode="cover" onError={() => setFailed(true)}
      style={{ width: "100%", height: "100%" }} />
  </View>;
}

export const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(24,46,48,0.45)", alignItems: "center", justifyContent: "flex-end" },
  sheet: { backgroundColor: G.canvas, width: "100%", maxWidth: 640, maxHeight: "90%", borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  choice: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: G.edge,
    maxWidth: "100%", backgroundColor: G.surface, justifyContent: "center", alignItems: "center" },
  label: { ...typeStyles.action, color: G.action, flexShrink: 1 },
  card: { gap: 12, backgroundColor: G.surface, padding: 16, borderRadius: 16 },
  photo: { backgroundColor: G.subtle, width: "100%", aspectRatio: 4 / 3, maxHeight: 380, borderRadius: 16, overflow: "hidden" },
});
