import { editorialStyles } from "../constants/editorialStyles";
import { EDITORIAL } from "../constants/colors";
import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import IndiaMap, { type MapMarker } from "../components/map/IndiaMap";
import PressableScale from "../components/common/PressableScale";
import { INDIA_STATES } from "../constants/indiaMap";
import { useApiQuery } from "../hooks/useApiQuery";
import { getCatalogStates } from "../services/endpoints/catalog";
import { getPlaces } from "../services/endpoints";
import { useAppStore } from "../stores/appStore";

export default function MapScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const setDestinationState = useAppStore((s) => s.setDestinationState);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [regionQuery, setRegionQuery] = useState("");
  const [choosing, setChoosing] = useState(true);
  const directory = useApiQuery(signal => getCatalogStates(signal), []);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Catalog places for the selected state, plotted at their real coordinates.
  const { data: statePlaces, loading: placesLoading, error: placesError, refetch: retryPlaces } = useApiQuery(
    (signal) =>
      selected
        ? getPlaces({ state: selected, limit: 50, page }, signal)
        : Promise.resolve(null),
    [selected, page]
  );
  const markers: MapMarker[] = useMemo(
    () =>
      (placesLoading ? [] : statePlaces?.items ?? []).filter(p => p.stateName === selected).flatMap((p) =>
        p.lat != null && p.lng != null
          ? [{ id: p.id, name: p.name, lat: p.lat, lng: p.lng }]
          : []
      ),
    [statePlaces, selected, placesLoading]
  );
  const active = !placesLoading ? statePlaces?.items.find((p) => p.id === activeId && p.stateName === selected) ?? null : null;

  const query = (Array.isArray(q) ? q[0] : q)?.trim().toLowerCase() ?? "";

  const matches = useMemo(() => {
    if (!query) return INDIA_STATES.map((s) => s.name);
    return INDIA_STATES.filter((s) => s.name.toLowerCase().includes(query)).map(
      (s) => s.name
    );
  }, [query]);

  const handleSelect = (name: string) => {
    setSelected(name);
    setPage(1); setChoosing(false);
    setActiveId(null);
    setDestinationState(name);
  };

  return (
    <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <PressableScale style={styles.backBtn} onPress={() => router.canGoBack() ? router.back() : router.replace("/states" as never)} haptic={false}>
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

          <PressableScale accessibilityRole="button" style={styles.primaryBtn} onPress={() => setChoosing(!choosing)}><Text style={styles.primaryText}>{choosing ? 'Hide region choices' : 'Choose a map region'}</Text></PressableScale>
          {choosing ? <View style={styles.selectedCard}>
            <Text style={styles.subtitle}>Choose by name or tap the map. Regions without an outline still have catalog lists.</Text>
            <TextInput accessibilityLabel="Filter map regions" value={regionQuery} onChangeText={setRegionQuery} placeholder="State or union territory" placeholderTextColor="#C9DCF2" style={{color:'white',padding:14,borderWidth:1,borderColor:'#7FB0E8',borderRadius:10,marginVertical:12,fontSize:17}} />
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(directory.data?.map(r => r.name) ?? INDIA_STATES.map(r => r.name)).filter(name => name.toLowerCase().includes(regionQuery.toLowerCase())).map(name => <PressableScale key={name} accessibilityRole="button" accessibilityLabel={`Map region ${name}`} aria-pressed={selected===name} accessibilityState={{selected:selected===name}} style={styles.primaryBtn} onPress={() => handleSelect(name)}><Text style={styles.primaryText}>{name}</Text></PressableScale>)}</View>
          </View> : null}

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
                  : placesError ? "Could not load places for this state"
                  : markers.length
                    ? `Page ${page}: ${markers.length} mapped of ${statePlaces?.items.length ?? 0} places; ${statePlaces?.total ?? 0} catalog records in this region — tap a dot`
                    : "No catalog places with coordinates here yet"}
              </Text>
              <PressableScale
                haptic={false}
                onPress={() => {
                  setSelected(null); setPage(1); setChoosing(true);
                  setActiveId(null);
                }}
              >
                <Text style={styles.zoomOut}>All India</Text>
              </PressableScale>
            </View>
          ) : null}

          {selected && placesError ? <PressableScale style={styles.primaryBtn} onPress={retryPlaces}><Text style={styles.primaryText}>Retry loading places</Text></PressableScale> : null}

          {selected && !placesLoading && !placesError && statePlaces ? <View style={styles.selectedCard}>
            <Text style={styles.selectedName}>Places on this map page</Text>
            <Text style={styles.subtitle}>The same catalog page supplies this list and its plotted dots. Places without coordinates remain readable here.</Text>
            {statePlaces.items.map(place => <View key={place.id} style={{marginTop:12,gap:6}}><Text style={styles.placeName}>{place.name}</Text><Text style={styles.subtitle}>{markers.some(m => m.id === place.id) ? 'Coordinates available' : 'Coordinates unknown; not plotted'}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><PressableScale accessibilityRole="button" accessibilityLabel={`Select ${place.name} on map`} aria-pressed={activeId===place.id} accessibilityState={{selected:activeId===place.id}} disabled={!markers.some(m => m.id === place.id)} style={styles.primaryBtn} onPress={() => setActiveId(place.id)}><Text style={styles.primaryText}>Select on map</Text></PressableScale><PressableScale accessibilityRole="button" accessibilityLabel={`Open map place ${place.name}`} style={styles.primaryBtn} onPress={() => router.push(`/destination/${place.id}`)}><Text style={styles.primaryText}>Open details</Text></PressableScale></View></View>)}
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:16}}><PressableScale accessibilityRole="button" disabled={page<=1} accessibilityState={{disabled:page<=1}} style={[styles.primaryBtn,{opacity:page <= 1 ? .5 : 1}]} onPress={() => {setPage(p=>p-1);setActiveId(null);}}><Text style={styles.primaryText}>Previous map page</Text></PressableScale><PressableScale accessibilityRole="button" disabled={page*50>=statePlaces.total} accessibilityState={{disabled:page*50>=statePlaces.total}} style={[styles.primaryBtn,{opacity:page * 50 >= statePlaces.total ? .5 : 1}]} onPress={() => {setPage(p=>p+1);setActiveId(null);}}><Text style={styles.primaryText}>Next map page</Text></PressableScale></View>
          </View> : null}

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
                onPress={() => router.push({pathname:"/state",params:{name:selected}} as never)}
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
  title: { color: "white", fontSize: 28, marginTop: 6, ...editorialStyles.title },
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
    padding: 16,
    ...editorialStyles.travelCard,
  },
  placeName: { color: "white", fontSize: 19, fontWeight: "800", marginTop: 4 },
  placeBrief: { color: "#C9DCF2", fontSize: 13, lineHeight: 19, marginTop: 6 },
  placeOpen: { color: "#FFE66D", fontWeight: "800", marginTop: 10 },
  selectedCard: {
    marginTop: 24,
    padding: 18,
    ...editorialStyles.raisedCard,
  },
  selectedLabel: { color: "#7FB0E8", fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  selectedName: { color: "white", fontSize: 22, fontWeight: "800", marginTop: 6 },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: "#E8581A",
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  primaryText: { color: "white", fontWeight: "800", fontSize: 15 },
});
