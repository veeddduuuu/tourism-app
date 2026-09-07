import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import IndiaMap from "../components/map/IndiaMap";
import PressableScale from "../components/common/PressableScale";
import { INDIA_STATES } from "../constants/indiaMap";
import { useAppStore } from "../stores/appStore";

export default function MapScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const setDestinationState = useAppStore((s) => s.setDestinationState);
  const [selected, setSelected] = useState<string | null>(null);

  const query = (Array.isArray(q) ? q[0] : q)?.trim().toLowerCase() ?? "";

  const matches = useMemo(() => {
    if (!query) return INDIA_STATES.map((s) => s.name);
    return INDIA_STATES.filter((s) => s.name.toLowerCase().includes(query)).map(
      (s) => s.name
    );
  }, [query]);

  const handleSelect = (name: string) => {
    if (query && !matches.includes(name)) return;
    setSelected(name);
    setDestinationState(name);
  };

  return (
    <LinearGradient colors={["#04122A", "#0A2E5C", "#123E78"]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <PressableScale style={styles.backBtn} onPress={() => router.back()} haptic={false}>
            <Text style={styles.backText}>← Back</Text>
          </PressableScale>

          <Text style={styles.kicker}>EXPLORE INDIA</Text>
          <Text style={styles.title}>Interactive map</Text>
          {query ? (
            <Text style={styles.subtitle}>
              {matches.length
                ? `Showing ${matches.length} match${matches.length === 1 ? "" : "es"} for “${query}”`
                : `No states match “${query}”. Tap any state below.`}
            </Text>
          ) : (
            <Text style={styles.subtitle}>Tap a state to set your destination.</Text>
          )}

          <View style={styles.mapWrap}>
            <IndiaMap selected={selected} onSelect={handleSelect} />
          </View>

          {selected ? (
            <View style={styles.selectedCard}>
              <Text style={styles.selectedLabel}>Selected</Text>
              <Text style={styles.selectedName}>{selected}</Text>
              <PressableScale
                style={styles.primaryBtn}
                onPress={() => router.push("/state-selector")}
              >
                <Text style={styles.primaryText}>Continue with {selected} →</Text>
              </PressableScale>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  backBtn: { alignSelf: "flex-start", paddingVertical: 6 },
  backText: { color: "#DCEEFF", fontWeight: "700" },
  kicker: {
    color: "#7FB0E8",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 8,
  },
  title: { color: "white", fontSize: 28, fontWeight: "800", marginTop: 6 },
  subtitle: { color: "#C9DCF2", fontSize: 14, lineHeight: 21, marginTop: 8 },
  mapWrap: { alignItems: "center", marginTop: 20 },
  selectedCard: {
    marginTop: 24,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  selectedLabel: { color: "#7FB0E8", fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  selectedName: { color: "white", fontSize: 22, fontWeight: "800", marginTop: 6 },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: "#FF6B35",
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  primaryText: { color: "white", fontWeight: "800", fontSize: 15 },
});
