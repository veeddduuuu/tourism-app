import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import IndiaMap, { type MapMarker } from "../components/map/IndiaMap";
import PressableScale from "../components/common/PressableScale";
import { INDIA_STATES } from "../constants/indiaMap";
import { useApiQuery } from "../hooks/useApiQuery";
import { getPlaces } from "../services/endpoints";
import { useAppStore } from "../stores/appStore";

export default function MapScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const setDestinationState = useAppStore((s) => s.setDestinationState);
  const [selected, setSelected] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Catalog places for the selected state, plotted at their real coordinates.
  const { data: statePlaces, loading: placesLoading } = useApiQuery(
    (signal) =>
      selected
        ? getPlaces({ state: selected, limit: 50 }, signal)
        : Promise.resolve(null),
    [selected]
  );
  const markers: MapMarker[] = useMemo(
    () =>
      (statePlaces?.items ?? []).flatMap((p) =>
        p.lat != null && p.lng != null
          ? [{ id: p.id, name: p.name, lat: p.lat, lng: p.lng }]
          : []
      ),
    [statePlaces]
  );
  const active = statePlaces?.items.find((p) => p.id === activeId) ?? null;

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
    setActiveId(null);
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
            <Text style={styles.subtitle}>Tap a state to see its Aaroh places and set your destination.</Text>
          )}

          <View style={styles.mapWrap}>
            <IndiaMap
              selected={selected}
              onSelect={handleSelect}
              markers={markers}
              activeMarker={activeId}
              onMarkerPress={(m) => setActiveId(m.id)}
              zoomToSelected={Boolean(selected)}
            />
          </View>

          {selected ? (
            <View style={styles.mapMetaRow}>
              <Text style={styles.mapMeta}>
                {placesLoading
                  ? "Loading places…"
                  : markers.length
                    ? `${markers.length} Aaroh place${markers.length === 1 ? "" : "s"} on the map — tap a dot`
                    : "No catalog places with coordinates here yet"}
              </Text>
              <PressableScale
                haptic={false}
                onPress={() => {
                  setSelected(null);
                  setActiveId(null);
                }}
              >
                <Text style={styles.zoomOut}>All India</Text>
              </PressableScale>
            </View>
          ) : null}

          {active ? (
            <PressableScale
              style={styles.placeCard}
              onPress={() => router.push(`/destination/${active.id}`)}
            >
              <Text style={styles.selectedLabel}>
                {[active.category, active.cityName].filter(Boolean).join(" · ").toUpperCase()}
              </Text>
              <Text style={styles.placeName}>{active.name}</Text>
              {active.historyBrief ? (
                <Text style={styles.placeBrief} numberOfLines={3}>
                  {active.historyBrief}
                </Text>
              ) : null}
              <Text style={styles.placeOpen}>Open place →</Text>
            </PressableScale>
          ) : null}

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
  mapMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  mapMeta: { color: "#C9DCF2", fontSize: 13, flex: 1, marginRight: 12 },
  zoomOut: { color: "#FFB38A", fontWeight: "800" },
  placeCard: {
    marginTop: 16,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,230,109,0.4)",
  },
  placeName: { color: "white", fontSize: 19, fontWeight: "800", marginTop: 4 },
  placeBrief: { color: "#C9DCF2", fontSize: 13, lineHeight: 19, marginTop: 6 },
  placeOpen: { color: "#FFE66D", fontWeight: "800", marginTop: 10 },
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
