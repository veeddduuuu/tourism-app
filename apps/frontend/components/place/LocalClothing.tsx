import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { ChevronRight, Shirt } from "lucide-react-native";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { regionalGarment } from "../../lib/threads";

export default function LocalClothing({ city, state }: { city?: string | null; state?: string | null }) {
  const garment = regionalGarment(state, city);
  if (!garment) return null;
  return (
    <PressableScale accessibilityRole="link" accessibilityLabel={`Local clothing · ${garment.name}`}
      style={styles.card} onPress={() => router.push({
        pathname: "/feature/[id]",
        params: { id: "wardrobe", garment: garment.id, state: garment.state },
      })}>
      <View style={styles.icon}><Shirt size={21} color={G.action} /></View>
      <View style={styles.copy}>
        <Text style={styles.label}>Local clothing</Text>
        <Text style={styles.name}>{garment.name}</Text>
      </View>
      <ChevronRight size={19} color={G.action} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
    borderRadius: 17, backgroundColor: G.surface, borderWidth: 1, borderColor: G.line,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: G.subtle },
  copy: { flex: 1, minWidth: 0 },
  label: { ...typeStyles.secondary, color: G.secondary },
  name: { ...typeStyles.action, color: G.text },
});
