import type mapLabels from "../components/language/map.json";
import { useAppLanguage } from "../providers/AppLanguageProvider";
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
import { coordinates } from "../lib/discovery/catalog";
import { useDiscoveryPreferences } from "../lib/discovery/preferences";
import { matchesRegion, regionNames } from "../lib/regions";
import { getCatalogStates } from "../services/endpoints/catalog";
import { getPlaces } from "../services/endpoints/places";

const limit = 50;

export default function MapScreen() {
  const { t, direction, language } = useAppLanguage();
  const params = useLocalSearchParams<{ q?: string; selected?: string; city?: string; place?: string; view?: string }>();
  const [selected, setSelected] = useState<string | null>(typeof params.selected === "string" ? params.selected : null);
  const [city, setCity] = useState(typeof params.city === "string" ? params.city : "");
  const [place, setPlace] = useState(typeof params.place === "string" ? params.place : "");
  const [view, setView] = useState<"Map" | "List">(params.view === "List" ? "List" : "Map");
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState(typeof params.q === "string" ? params.q : "");
  const discoveryCity = useDiscoveryPreferences().city;
  const [activeId, setActiveId] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const directory = useApiQuery(getCatalogStates);
  const catalog = directory.data ?? [];
  const regionLabel = (name: string) => {
    const region = INDIA_STATES.find(item => matchesRegion(item.name, name) && matchesRegion(name, item.name));
    return region ? t(region.id as keyof typeof mapLabels.en) : name;
  };
  const number = new Intl.NumberFormat(language);
  const names = regionNames(INDIA_STATES, catalog).filter(name => {
    const region = catalog.find(item => item.name === name);
    return matchesRegion([name, regionLabel(name), region?.region, region?.capital].join(" "), query);
  });
  const scopeKey = JSON.stringify([selected, city, place, page]);
  const places = useApiQuery(async signal => selected || city ? {
    key: scopeKey, ...await getPlaces({ state: selected ?? undefined, city, search: place, limit, page }, signal),
  } : null, [scopeKey]);
  const data = places.data?.key === scopeKey ? places.data : null;
  const markers = data?.items.flatMap(item => {
    const point = coordinates(item.lat, item.lng);
    return point ? [{ id: item.id, name: item.name, ...point }] : [];
  }) ?? [];
  const pinIds = new Set(markers.map(marker => marker.id));
  const orderedMarkers = [...markers.filter(marker => marker.id !== activeId), ...markers.filter(marker => marker.id === activeId)];
  const active = data?.items.find(p => p.id === activeId);
  const filtering = !!query.trim();

  function resetPage(next: number) {
    setPage(next);
    setActiveId(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function select(name: string | null, cityName = "") {
    Keyboard.dismiss();
    setSelected(name);
    setCity(cityName);
    setQuery("");
    setPlace("");
    resetPage(1);
  }
  function focusMarker(id: string) {
    setActiveId(id);
    setView("Map");
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return <JourneyScreen light direction={direction} scrollRef={scroll} title={t("screenExploreIndia")} parent="/explore">
    <View style={s.row}>
      {(["Map", "List"] as const).map(mode => <PressableScale key={mode} accessibilityLabel={t(mode === "Map" ? "mapMode" : "mapList")}
        aria-pressed={view === mode} accessibilityState={{ selected: view === mode }} onPress={() => setView(mode)}
        style={{ flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 14, padding: 8,
          backgroundColor: view === mode ? G.action : G.surface }}>
        <Text style={[styles.link, view === mode && { color: G.inverse }]}>{t(mode === "Map" ? "mapMode" : "mapList")}</Text>
      </PressableScale>)}
    </View>
    <RegionFilter label={t("screenFindAStateOrTerritory")} selection={selected ? regionLabel(selected) : selected}
      hint={t("screenTapAStateOnTheMapOr")} value={query} change={setQuery} />
    {view === "Map" && !filtering && <View style={{ alignItems: "center" }}>
      <IndiaMap selected={selected} onSelect={select} regionLabel={regionLabel} markers={orderedMarkers} activeMarker={activeId}
        onMarkerPress={marker => focusMarker(marker.id)} zoomToSelected={!!selected} />
    </View>}
    {!selected && !city && !filtering && discoveryCity &&
      <Action title={`${t("mapOf")} · ${discoveryCity.name}`} onPress={() => select(discoveryCity.stateName, discoveryCity.name)} />}
    {(selected || city) && !filtering && <View style={[s.group, { backgroundColor: G.surface, padding: 16, borderRadius: 16 }]}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.heading}>{city || (selected && regionLabel(selected))}</Text>
      {city && selected && <Text style={s.secondary}>{regionLabel(selected)}</Text>}
      {!!place && <View style={s.row}>
        <Text style={s.body}>{t("mapMatches")} · “{place}”</Text>
        <Action title={t("screenClearPlaceFilter")} onPress={() => { setPlace(""); resetPage(1); }} />
      </View>}
      <View style={s.row}>
        {selected && <Action variant="primary" title={city ? t("screenViewStatePlaces") : t("screenViewPlaces")} onPress={() => {
          if (place) router.push({ pathname: "/state", params: { name: selected, place } });
          else openRegion(selected);
        }} />}
        {selected && <PlanHere name={selected} />}
        <Action title={`${t("mapShortOutings")} · ${city || (selected && regionLabel(selected))}`} onPress={() => router.push({
          pathname: "/outings",
          params: { ...(city ? { city } : {}), ...(selected ? { state: selected } : {}) },
        })} />
        <Action title={`${t("mapTrails")} · ${city || (selected && regionLabel(selected))}`} onPress={() => router.push({
          pathname: "/trails",
          params: { ...(city ? { city } : {}), ...(selected ? { state: selected } : {}) },
        })} />
        {selected && city && <Action title={`${t("mapAllPlaces")} · ${regionLabel(selected)}`} onPress={() => select(selected)} />}
        <Action title={t("screenAllIndia")} onPress={() => select(null)} />
      </View>
      {view === "Map" && selected && !INDIA_STATES.some(state => state.name === selected) &&
        <Text style={s.body}>{t("screenNoRegionOutlineIsAvailableTheList")}</Text>}
      {active && <Action title={`${t("mapOpen")} · ${active.name}`} onPress={() => router.push(`/destination/${active.id}`)} />}
    </View>}
    {((view === "List" && !selected && !city) || filtering) && <View style={s.group}>
      <QueryFeedback loading={directory.loading} error={directory.error} retry={directory.refetch}
        empty={!names.length ? t("screenNoMatchesClearTheFilterToSee") : undefined} />
      {names.map(name => <PressableScale key={name} accessibilityLabel={`${t("mapRegion")} · ${regionLabel(name)}`}
        aria-pressed={name === selected} accessibilityState={{ selected: name === selected }} onPress={() => select(name)}
        style={[styles.line, { padding: 12, borderRadius: 12, backgroundColor: name === selected ? G.subtle : G.surface }]}>
        <Text style={styles.link}>{regionLabel(name)}</Text>
        {name === selected && <Check size={20} color={G.action} />}
      </PressableScale>)}
    </View>}
    {!filtering && (selected || city) && <View style={s.group}>
      <QueryFeedback loading={places.loading} error={places.error} retry={places.refetch}
        empty={data && !data.items.length ? t("screenNoPlacesAvailableHereYet") : undefined} />
      {!!data?.items.length && <>
        <Text style={s.heading}>{t("mapPage")} {number.format(page)}</Text>
        <Text style={s.body}>{t("mapPinsOnPage")}: {number.format(markers.length)} / {number.format(data.items.length)}</Text>
        {data.items.map(place => <View key={place.id} style={[s.group, { paddingVertical: 12, borderTopWidth: 1, borderColor: G.line }]}>
          <Text style={s.body}>{place.name}</Text>
          <View style={s.row}>
            {pinIds.has(place.id) ?
              <PressableScale accessibilityLabel={`${t("mapSelect")} · ${place.name}`} aria-pressed={activeId === place.id} accessibilityState={{ selected: activeId === place.id }}
                style={styles.line} onPress={() => focusMarker(place.id)}>
                <MapPin size={20} color={G.action} /><Text style={styles.link}>{t("screenShowPin")}</Text>
              </PressableScale> : <Text style={s.secondary}>{t("screenNoMapPin")}</Text>}
            <PressableScale accessibilityLabel={`${t("mapOpen")} · ${place.name}`} style={styles.line}
              onPress={() => router.push(`/destination/${place.id}`)}>
              <Text style={styles.link}>{t("screenOpenDetails")}</Text>
            </PressableScale>
          </View>
        </View>)}
      </>}
      <View style={s.row}>
        {page > 1 && <Action title={t("screenPreviousMapPage")} onPress={() => resetPage(page - 1)} />}
        {data && page * limit < data.total && <Action title={t("screenNextMapPage")} onPress={() => resetPage(page + 1)} />}
      </View>
    </View>}
  </JourneyScreen>;
}
