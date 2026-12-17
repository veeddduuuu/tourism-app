import { useRef, useState } from "react";
import { Keyboard, View, type ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Check, MapPin } from "lucide-react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { openRegion, PlanHere, RegionFilter, styles } from "../components/discovery/Regions";
import IndiaMap from "../components/map/IndiaMap";
import { INDIA_STATES } from "../constants/indiaMap";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import { matchesRegion, regionNames } from "../lib/regions";
import { getCatalogStates } from "../services/endpoints/catalog";
import { getPlaces } from "../services/endpoints/places";

const limit = 50;

export default function MapScreen() {
  const params = useLocalSearchParams<{ q?: string; selected?: string }>();
  const [selected, setSelected] = useState<string | null>(params.selected || null);
  const [view, setView] = useState<"Map" | "List">("Map");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState(params.q ?? "");
  const [activeId, setActiveId] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const directory = useApiQuery(getCatalogStates);
  const catalog = directory.data ?? [];
  const names = regionNames(INDIA_STATES, catalog).filter(name => {
    const region = catalog.find(item => item.name === name);
    return matchesRegion([name, region?.region, region?.capital].join(" "), query);
  });
  const places = useApiQuery(async signal => selected ?
    { selected, ...await getPlaces({ state: selected, limit, page }, signal), page } : null, [selected, page]);
  const data = places.data?.selected === selected && places.data?.page === page ? places.data : null;
  const markers = data?.items.flatMap(p => p.lat != null && p.lng != null && p.stateName === selected
    ? [{ id: p.id, name: p.name, lat: p.lat, lng: p.lng }] : []) ?? [];
  const active = data?.items.find(p => p.id === activeId);
  const filtering = !!query.trim();

  function resetPage(next: number) {
    setPage(next);
    setActiveId(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function select(name: string | null) {
    Keyboard.dismiss();
    setSelected(name);
    setQuery("");
    resetPage(1);
  }
  function focusMarker(id: string) {
    setActiveId(id);
    setView("Map");
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return <JourneyScreen light scrollRef={scroll} title="Explore India" parent="/explore">
    <View style={s.row}>
      {(["Map", "List"] as const).map(mode => <PressableScale key={mode} accessibilityLabel={mode}
        aria-pressed={view === mode} accessibilityState={{ selected: view === mode }} onPress={() => setView(mode)}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 14, padding: 8,
          backgroundColor: view === mode ? G.action : G.surface }}>
        <Text style={[styles.link, view === mode && { color: G.inverse }]}>{mode}</Text>
      </PressableScale>)}
    </View>
    <RegionFilter label="Find a state or territory" selection={selected}
      hint="Tap a state on the map or choose it from List. Select View places to see the sights." value={query} change={setQuery} />
    {view === "Map" && !filtering && <View style={{ alignItems: "center" }}>
      <IndiaMap selected={selected} onSelect={select} markers={markers} activeMarker={activeId}
        onMarkerPress={marker => focusMarker(marker.id)} zoomToSelected={!!selected} />
    </View>}
    {selected && !filtering && <View style={[s.group, { backgroundColor: G.surface, padding: 16, borderRadius: 16 }]}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.heading}>{selected}</Text>
      <View style={s.row}>
        <Action variant="primary" title="View places" onPress={() => openRegion(selected)} />
        <PlanHere name={selected} />
        <Action title="All India" onPress={() => select(null)} />
      </View>
      {view === "Map" && !INDIA_STATES.some(state => state.name === selected) &&
        <Text style={s.body}>No outline available. Use View places to explore this region.</Text>}
      {active && <Action title={`Open ${active.name}`} onPress={() => router.push(`/destination/${active.id}`)} />}
    </View>}
    {(view === "List" || filtering) && <View style={s.group}>
      <QueryFeedback loading={directory.loading} error={directory.error} retry={directory.refetch}
        empty={!names.length ? "No matches. Clear the filter to see all regions." : undefined} />
      {names.map(name => <PressableScale key={name} accessibilityLabel={`Map region ${name}`}
        aria-pressed={name === selected} accessibilityState={{ selected: name === selected }} onPress={() => select(name)}
        style={[styles.line, { padding: 12, borderRadius: 12, backgroundColor: name === selected ? G.subtle : G.surface }]}>
        <Text style={styles.link}>{name}</Text>
        {name === selected && <Check size={20} color={G.action} />}
      </PressableScale>)}
    </View>}
    {view === "Map" && !filtering && selected && <View style={s.group}>
      <QueryFeedback loading={places.loading} error={places.error} retry={places.refetch}
        empty={data && !data.items.length ? "No places available here yet." : undefined} />
      {!!data?.items.length && <>
        <Text style={s.heading}>Places · page {page}</Text>
        <Text style={s.body}>{markers.length} of {data.items.length} places on this page have map pins.</Text>
        {data.items.map(place => <View key={place.id} style={[s.group, { paddingVertical: 12, borderTopWidth: 1, borderColor: G.line }]}>
          <Text style={s.body}>{place.name}</Text>
          <View style={s.row}>
            {markers.some(m => m.id === place.id) ?
              <PressableScale accessibilityLabel={`Select ${place.name} on map`} aria-pressed={activeId === place.id} accessibilityState={{ selected: activeId === place.id }}
                style={styles.line} onPress={() => focusMarker(place.id)}>
                <MapPin size={20} color={G.action} /><Text style={styles.link}>Show pin</Text>
              </PressableScale> : <Text style={s.secondary}>No map pin</Text>}
            <PressableScale accessibilityLabel={`Open map place ${place.name}`} style={styles.line}
              onPress={() => router.push(`/destination/${place.id}`)}>
              <Text style={styles.link}>Open details</Text>
            </PressableScale>
          </View>
        </View>)}
      </>}
      <View style={s.row}>
        {page > 1 && <Action title="Previous map page" onPress={() => resetPage(page - 1)} />}
        {data && page * limit < data.total && <Action title="Next map page" onPress={() => resetPage(page + 1)} />}
      </View>
    </View>}
  </JourneyScreen>;
}
