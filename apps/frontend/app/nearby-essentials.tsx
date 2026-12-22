import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import { ChevronDown, ExternalLink, MapPin } from "lucide-react-native";
import { validCoordinates } from "@aaroh/shared";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import { TextInput } from "../components/common/EditorialControls";
import Text from "../components/common/ReadableText";
import { TripMap } from "../components/trip/TripMap";
import type { MapMarker } from "../components/trip/tripMapModel";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import { getNearbyEssentials } from "../services/endpoints/listings";
import { getCities } from "../services/endpoints/places";
import { buildEssentialSearchUrl, ESSENTIAL_SERVICES, INDIA_EMERGENCY_NUMBERS } from "../lib/travelTools";
import { mapsDirections } from "../lib/tripCompanion";
import { requestLocationAccess } from "../lib/deviceAccess";

type Center = { lat: number; lng: number; label: string; own?: boolean };

export default function NearbyEssentials() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ city?: string; lat?: string; lng?: string }>();
  const city = typeof params.city === "string" ? params.city : "";
  const [area, setArea] = useState(city);
  const [manual, setManual] = useState<Center>();
  const [category, setCategory] = useState(ESSENTIAL_SERVICES[0]);
  const [selecting, setSelecting] = useState(false);
  const [changing, setChanging] = useState(!city);
  const [list, setList] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [picked, setPicked] = useState("");
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");
  const [failedUrl, setFailedUrl] = useState("");
  const cities = useApiQuery(signal => getCities(undefined, signal));
  const exact = city && cities.data?.find(item => item.name.toLowerCase() === city.split(",")[0].trim().toLowerCase());
  const coords = { lat: params.lat?.trim() ? Number(params.lat) : NaN, lng: params.lng?.trim() ? Number(params.lng) : NaN };
  const catalog = exact && exact.lat != null && exact.lng != null
    ? { lat: Number(exact.lat), lng: Number(exact.lng), label: exact.name } : undefined;
  const center: Center | undefined = manual ?? (validCoordinates(coords) ? { ...coords, label: city || "Trip stop" } : catalog);
  const lat = center?.lat;
  const lng = center?.lng;
  const query = useApiQuery(signal => lat != null && lng != null
    ? getNearbyEssentials(lat, lng, category.id, signal) : Promise.resolve(null), [lat, lng, category.id]);
  const items = query.loading || query.error ? [] : query.data?.items ?? [];
  const selected = items.find(item => item.id === picked);
  const origin: MapMarker[] = center ? [{ ...center, id: "origin", kind: center.own ? "current" : "origin", label: "•", color: G.action }] : [];
  const pins: MapMarker[] = items.map((item, index) => ({
    ...item, kind: "service", label: String(index + 1), color: item.id === picked ? G.action : "#9E4025",
  }));
  const matches = cities.data?.filter(item => item.lat != null && item.lng != null &&
    item.name.toLowerCase().includes(area.trim().toLowerCase())).slice(0, 6) ?? [];

  async function locate() {
    if (locating) return;
    setLocating(true);
    setNotice("");
    try {
      const permission = await requestLocationAccess();
      if (!permission.granted) { setNotice("Location is off. Choose a city or enable it in You → Privacy & permissions."); return; }
      const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setManual({ lat: fix.coords.latitude, lng: fix.coords.longitude, label: "My location", own: true });
      setPicked("");
      setChanging(false);
    } catch {
      setNotice("Couldn’t find your location. Choose a city to continue.");
    } finally {
      setLocating(false);
    }
  }

  function open(url: string) {
    setFailedUrl("");
    void Linking.openURL(url).catch(() => setFailedUrl(url));
  }

  return <JourneyScreen light title={t("nearbyEssentials")} parent="/tools">
    <View style={styles.row}>
      <Action title={center?.label || t("screenChooseCity")} icon={<MapPin size={16} color={G.action} />} onPress={() => setChanging(!changing)} />
      <Action title={category.label} icon={<ChevronDown size={16} color={G.action} />} onPress={() => setSelecting(!selecting)} />
    </View>
    {changing && <View style={s.group}>
      <TextInput accessibilityLabel={t("screenFindACity")} value={area} onChangeText={setArea} placeholder={t("screenFindACity")} />
      <Action title={t("screenUseMyLocation")} loading={locating} onPress={() => void locate()} />
      <QueryFeedback loading={cities.loading} error={cities.error} retry={cities.refetch} />
      {matches.map(item => <PressableScale key={item.id} style={styles.item} onPress={() => {
        setManual({ lat: Number(item.lat), lng: Number(item.lng), label: item.name });
        setArea(item.name); setChanging(false); setPicked(""); setNotice("");
      }}><Text style={s.body}>{item.name} · {item.stateName}</Text></PressableScale>)}
    </View>}
    {notice && <Text accessibilityRole="alert" style={s.secondary}>{notice}</Text>}
    {selecting && <View style={s.group}>{ESSENTIAL_SERVICES.map(item => (
      <PressableScale key={item.id} accessibilityState={{ selected: item.id === category.id }} style={styles.item}
        onPress={() => { setCategory(item); setSelecting(false); setPicked(""); }}>
        <Text style={s.body}>{item.label}</Text>
      </PressableScale>
    ))}</View>}
    {center && <>
      {!list && <TripMap markers={[...origin, ...pins]} focus={`${lat}:${lng}:${category.id}:${items.length}`} onSelect={id => { if (id !== "origin") setPicked(id); }} />}
      <View style={styles.row}>
        <Action title={list ? t("screenShowMap") : t("screenShowList")} onPress={() => setList(!list)} />
        <Action title={t("screenSearchInGoogleMaps")} icon={<ExternalLink color={G.action} size={15} />}
          onPress={() => open(buildEssentialSearchUrl(category, center.own ? "" : center.label))} />
      </View>
      <QueryFeedback loading={query.loading} error={query.error} retry={query.refetch}
        empty={query.data && !items.length ? t("screenNoResultsInThisArea") : undefined} />
      {selected && <View style={s.group} accessibilityLiveRegion="polite">
        <Text accessibilityRole="header" style={s.heading}>{selected.name}</Text>
        <Text style={s.secondary}>{selected.distanceKm.toFixed(1)} km from {center.own ? t("screenYou") : center.label}</Text>
        <Action variant="primary" title={t("screenDirectionsInGoogleMaps")} onPress={() => open(mapsDirections(selected))} />
      </View>}
      {list && items.map((item, index) => (
        <PressableScale key={item.id} style={styles.item} onPress={() => setPicked(item.id)}>
          <Text style={s.body}>{index + 1}. {item.name}</Text>
          <Text style={s.secondary}>{item.distanceKm.toFixed(1)} km from {center.own ? t("screenYou") : center.label}</Text>
        </PressableScale>
      ))}
    </>}
    {!center && <Action title={t("screenSearchInGoogleMaps")} onPress={() => open(buildEssentialSearchUrl(category, area))} />}
    {!!failedUrl && <Text selectable style={s.body}>{failedUrl}</Text>}
    <Action title={emergency ? t("screenHideEmergencyNumbers") : t("screenEmergencyNumbers")} onPress={() => setEmergency(!emergency)} />
    {emergency && <View style={s.group}>{INDIA_EMERGENCY_NUMBERS.map(item => (
      <PressableScale key={item.number} style={styles.item} onPress={() => open(`tel:${item.number}`)}>
        <Text style={s.body}>{item.label} · {item.number}</Text>
      </PressableScale>
    ))}</View>}
  </JourneyScreen>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  item: { paddingVertical: 9, paddingHorizontal: 12, justifyContent: "center", borderBottomWidth: StyleSheet.hairlineWidth, borderColor: G.line },
});
