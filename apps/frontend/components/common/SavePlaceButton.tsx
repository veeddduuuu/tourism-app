import { useState } from "react";
import { Heart } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { EDITORIAL as E, GUIDE as G } from "../../constants/colors";
import { retryWishlist, toggleWishlist, useWishlist } from "../../stores/wishlistStore";
import PressableScale from "./PressableScale";

export default function SavePlaceButton({ id, light }: { id: string; light?: boolean }) {
  const saved = useWishlist();
  const [error, setError] = useState<string | null>(null);
  const selected = saved.ids.includes(id);

  return (
    <View style={styles.group}>
      <PressableScale
        accessibilityLabel={selected ? "Remove from device wishlist" : "Save on this device"}
        accessibilityState={{ selected, disabled: saved.busy || !saved.loaded }}
        disabled={saved.busy || !saved.loaded}
        onPress={() => {
          setError(null);
          void toggleWishlist(id).catch((failure: Error) => setError(failure.message));
        }}
        style={[styles.button, selected && styles.selected, light && { backgroundColor: selected ? G.accent : G.subtle }]}
      >
        <Heart size={20} color={E.ink} fill={selected ? E.ink : "transparent"} />
        <Text style={styles.label}>{!saved.loaded ? "Loading saved places…" : saved.busy ? "Saving…" : selected ? "Saved on this device" : "Save place"}</Text>
      </PressableScale>
      {(error || saved.error) && <Text accessibilityLiveRegion="polite" style={[styles.error, light && { color: G.danger }]}>{error ?? saved.error}</Text>}
      {saved.error && <PressableScale style={styles.button} onPress={() => void retryWishlist()}>
        <Text style={styles.label}>Retry device storage</Text>
      </PressableScale>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 6, maxWidth: "100%", alignSelf: "flex-start" },
  button: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 13, paddingVertical: 10, borderRadius: 10, backgroundColor: E.paper, minHeight: 46 },
  selected: { backgroundColor: E.coral },
  label: { flexShrink: 1, color: E.ink, fontWeight: "700" },
  error: { color: "#FFB9A7" },
});
