import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../common/JourneyScreen";
import { Pressable } from "../common/EditorialControls";
import { PlaceUnavailable } from "../common/PlaceAccess";
import SavePlaceButton from "../common/SavePlaceButton";
import StoryCard from "../common/StoryCard";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getHistory, getNearbyPlaces, getPlaceHub, getPlaces, type Place } from "../../services/endpoints";
import LocalClothing from "./LocalClothing";
import { PlaceConversation, TryOnTab, guideCard } from "./PlaceCulture";
import { hasCoordinates, PlaceHero, PlacePassport, VisitDetails } from "./PlaceOverview";
import {
  confirmChatLocation, hubLink, placeLocality, readPlaceContext, readPlaceTab, resolvePlace,
  type PlaceContext, type PlaceParams, type PlaceResolution, type PlaceTab,
} from "./placeContext";

const tabs: Record<PlaceTab, string> = {
  overview: "Overview", stories: "Stories", nearby: "Nearby", tips: "Tips",
  food: "Food", chat: "Sthanik Gyaan", wear: "Attire",
};

type Route = "destination" | "hub" | "viewer";

export default function PlaceJourney({ params, route }: { params: PlaceParams; route: "destination" | "hub" }) {
  const context = readPlaceContext(params);
  return <ResolvedPlace key={JSON.stringify(context)} context={context} route={route} tab={readPlaceTab(params.tab)}>
    {result => <PlacePage result={result} context={context} route={route} tab={readPlaceTab(params.tab)} />}
  </ResolvedPlace>;
}

type IdentifiedPlace = Extract<PlaceResolution, { kind: "place" | "area" }>;

export function ResolvedPlace({ context, route, tab, children }: {
  context: PlaceContext;
  route: Route;
  tab?: PlaceTab;
  children: (result: IdentifiedPlace) => React.ReactNode;
}) {
  const { data, loading, error, refetch } = useApiQuery(signal => resolvePlace(context, signal, route === "hub"));
  if (data?.kind === "offline") return <JourneyScreen light parent="/explore"
    title={data.entry.title} intro={data.pack.region.name}>
    <Text style={s.body}>From your downloaded region · {new Date(data.pack.downloadedAt).toLocaleDateString("en-IN")}</Text>
    {!!data.entry.description && <Text style={s.body}>{data.entry.description}</Text>}
    <Text style={s.secondary}>Catalog source · {data.entry.source || "Unavailable"}</Text>
    <Text style={s.body}>Reconnect for visit details, maps and the local guide.</Text>
    <SavePlaceButton light id={data.entry.id} />
    <Action title="Retry live details" loading={loading} onPress={refetch} />
    <Action title="Offline regions" onPress={() => router.push("/offline")} />
  </JourneyScreen>;
  if (loading || error || !data || data.kind === "missing") {
    if (!loading && !error && route === "hub" && (context.city || context.destination || context.place)) {
      return <JourneyScreen light title={context.place || "Local guide"} parent="/explore">
        <Text style={s.body}>We couldn’t find a matching catalog location.</Text>
        <Action title="Search India" onPress={() => router.push("/search")} />
        <AreaLink context={context} />
      </JourneyScreen>;
    }
    if (error && (error.status === 0 || error.status >= 500)) {
      return <JourneyScreen light title={context.place || "Place details"} parent="/explore">
        <QueryFeedback loading={loading} error={error} retry={refetch} />
        <Action title="Offline regions" onPress={() => router.push("/offline")} />
        <Action title="Search India" onPress={() => router.push("/search")} />
      </JourneyScreen>;
    }
    return <PlaceUnavailable loading={loading} error={error} retry={refetch} />;
  }
  if (data.kind === "chooseCity") return <JourneyScreen light title="Choose a city" parent="/explore">
    {data.cities.map(city => <Action key={city.id} title={placeLocality({ cityName: city.name, stateName: city.stateName })}
      onPress={() => router.setParams({ city: city.name, destination: city.stateName ?? "" })} />)}
    <Action title="Search India" onPress={() => router.push("/search")} />
  </JourneyScreen>;
  if (data.kind === "choose") return <JourneyScreen light title="Choose a place" parent="/explore">
    <Text style={s.body}>Check the location for “{context.place}”.</Text>
    {data.places.map(place => <Stop key={place.id} item={place} label={[placeLocality(place), place.category].filter(Boolean).join(" · ")}
      detail={place.historyBrief?.slice(0, 140)}
      open={() => {
        if (route === "viewer") router.setParams(hubLink(place, context.date).params);
        else router.push(hubLink(place, context.date, tab));
      }} />)}
    <Action title="Search India" onPress={() => router.push("/search")} />
    <AreaLink context={context} />
  </JourneyScreen>;
  return children(data);
}

function AreaLink({ context }: { context: PlaceContext }) {
  const area = context.city || context.destination;
  if (!context.place || !area) return null;
  return <Action title={`Explore ${area}`} onPress={() => router.push({
    pathname: "/place-hub", params: { city: area, destination: context.destination ?? "", date: context.date ?? "", tab: "nearby" },
  })} />;
}

function PlacePage({ result, context, tab, route }: {
  result: IdentifiedPlace;
  context: PlaceContext;
  tab: PlaceTab;
  route: "destination" | "hub";
}) {
  const place = result.kind === "place" ? result.place : null;
  const area = result.kind === "area" ? result : null;
  const city = place?.cityName || area?.city?.name;
  const state = place?.stateName || area?.state;
  const title = place?.name || area?.title || "Local guide";
  const query = { city: city || state || "India", place: place?.name, destination: state, date: context.date };
  const usesGuide = tab === "stories" || tab === "tips" || tab === "food" || tab === "wear";
  const [guideOpened, setGuideOpened] = useState(usesGuide);
  if (usesGuide && !guideOpened) setGuideOpened(true);
  const guide = useApiQuery(signal => guideOpened ? getPlaceHub(query, signal) : Promise.resolve(null), [guideOpened]);
  const hub = guide.data;
  const areaMatches = !!hub &&
    (!(place?.cityId || area?.city?.id) || hub.resolved.cityId === (place?.cityId || area?.city?.id)) &&
    (!(place?.stateId || area?.stateId) || hub.resolved.stateId === (place?.stateId || area?.stateId));
  const guideMatches = areaMatches && (!place || hub?.resolved.placeId === place.id);
  const intro = place ? [placeLocality(place), place.category].filter(Boolean).join(" · ") : city ? state : undefined;

  return <JourneyScreen light title={title} intro={intro || undefined} parent="/explore">
    <Action title="Translate for this visit" onPress={() => router.push({
      pathname: "/(tabs)/translate",
      params: { context: [...new Set([title, city, state].filter(Boolean))].join(", ").slice(0, 200) },
    })} />
    {!!place && <PlaceHero key={place.id} place={place} />}
    <View style={styles.tabs} accessibilityRole="tablist">
      {(Object.keys(tabs) as PlaceTab[]).map(key => <Pressable key={key}
        accessibilityRole="tab" accessibilityState={{ selected: tab === key }} aria-selected={tab === key}
        onPress={() => router.setParams({ tab: key })} style={[styles.tab, tab === key && styles.activeTab]}>
        <Text style={[styles.tabText, tab === key && { color: G.inverse }]}>{tabs[key]}</Text>
      </Pressable>)}
    </View>
    {tab === "overview" && <>
      <LocalClothing city={city} state={state} />
      {place && route === "destination" && <Action title="Explore around this place"
        onPress={() => router.push(hubLink(place, context.date, "nearby"))} />}
      {place ? <VisitDetails place={place} date={context.date} /> : <>
        <Text accessibilityRole="header" style={s.heading}>Explore {title}</Text>
        <Text style={s.body}>Choose a place for opening hours, directions and visit details.</Text>
        {(city || state) ? <NearbyPlaces place={null} city={city} state={state} date={context.date} /> :
          <Action title="Search India" onPress={() => router.push("/search")} />}
      </>}
      <Action title={`Sthanik Gyaan · Ask about ${title}`} onPress={() => router.setParams({ tab: "chat" })} />
      {!!place && <PlacePassport place={place} />}
    </>}
    {tab === "stories" && <>
      {!!place && <PlaceHistory place={place} />}
      {areaMatches && !place && hub?.history.map(entry => <View key={entry.id} style={guideCard}>
        <Text style={s.secondary}>{[entry.year, entry.era, entry.placeName].filter(Boolean).join(" · ")}</Text>
        <Text style={s.heading}>{entry.eventTitle}</Text>
        {!!entry.description && <Text style={s.body}>{entry.description}</Text>}
        <Action title="Read history" onPress={() => router.push(`/history/${entry.id}`)} />
      </View>)}
      {guideMatches && hub?.story?.grounded && hub.story.narration ? <StoryCard story={hub.story} /> :
        <QueryFeedback loading={guide.loading} error={guide.error} retry={guide.refetch}
          empty="A sourced audio story is unavailable for this location." />}
      {!!place && <Action title={`Videos of ${place.name}`} onPress={() =>
        router.push({ pathname: "/videos", params: { placeId: place.id, placeName: place.name } })} />}
      {place?.id === CURATED_MEDIA[0].id && <Action title="Compare archival & modern photos"
        onPress={() => router.push("/monument-time")} />}
      {!!state && <Action title={`Story of ${state}`}
        onPress={() => router.push({ pathname: "/story", params: { state } })} />}
    </>}
    {tab === "nearby" && <>
      <Action title="Nearby essentials map" onPress={() => router.push({
        pathname: "/nearby-essentials",
        params: { city: city ?? "", ...(place && hasCoordinates(place) ? { lat: String(place.lat), lng: String(place.lng) } : {}) },
      })} />
      <NearbyPlaces place={place} city={city} state={state} date={context.date} />
      {city && <View style={s.group}>
        <Text accessibilityRole="header" style={s.heading}>Food and stays in {city}</Text>
        <View style={s.row}>
          <Action title="Find restaurants" onPress={() => router.push({ pathname: "/listings", params: { city, kind: "restaurants" } })} />
          <Action title="Find overnight stays" onPress={() => router.push({ pathname: "/listings", params: { city, kind: "hotels" } })} />
        </View>
      </View>}
      <Action title="Explore the map" onPress={() => router.push({ pathname: "/map", params: { selected: state ?? "" } })} />
      {!!city && <Action title={`Aaroh Trails in ${city}`} onPress={() => router.push({ pathname: "/trails", params: { city } })} />}
    </>}
    {tab === "tips" && <>
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.heading}>Local customs</Text>
        <Action title="Ask about customs" onPress={() => router.setParams({ tab: "chat" })} />
        <Action title="Explore regional clothing" onPress={() => router.setParams({ tab: "wear" })} />
      </View>
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.heading}>Festivals and traditions</Text>
        <Text style={s.secondary}>Typical festival months from the catalog. Check the event guide for dates and venues.</Text>
        {!!context.date && <Text style={s.secondary}>Visit date · {context.date}</Text>}
        {areaMatches && hub?.festivals.map(item => <View key={item.id} style={guideCard}>
          <Text style={s.secondary}>{[item.isNational ? "India-wide" : item.stateName,
            item.month && new Date(2000, item.month - 1, 15).toLocaleString("en-IN", { month: "long" })].filter(Boolean).join(" · ")}</Text>
          <Text style={s.heading}>{item.name}</Text>
          {!!item.description && <Text style={s.body}>{item.description}</Text>}
          {!!item.traditions && <Text style={s.body}>{item.traditions}</Text>}
          <Action title="Festival guide" onPress={() => router.push(`/festival/${item.id}`)} />
        </View>)}
        <QueryFeedback loading={guide.loading} error={guide.error} retry={guide.refetch}
          empty={areaMatches && hub?.festivals.length ? undefined : "No relevant festival records are available."} />
      </View>
      <Action title="Download a region for offline reading" onPress={() => router.push("/offline")} />
      <Action title={city ? `Weather forecast · ${city}` : "Weather forecast"} onPress={() => router.push("/weather")} />
      {!!place && <PlacePassport place={place} />}
    </>}
    {tab === "food" && <>
      <Text accessibilityRole="header" style={s.heading}>{state ? `Dishes from ${state}` : "Regional dishes"}</Text>
      {areaMatches && hub?.foods.map(food => <View key={food.id} style={guideCard}>
        <Text style={s.heading}>{food.name}</Text>
        {!!food.category && <Text style={s.secondary}>{food.category}</Text>}
        {!!food.description && <Text style={s.body}>{food.description}</Text>}
        <Action title="View dish" onPress={() => router.push(`/food/${food.id}`)} />
      </View>)}
      <QueryFeedback loading={guide.loading} error={guide.error} retry={guide.refetch}
        empty={areaMatches && hub?.foods.length ? undefined : "No dishes are listed for this region."} />
      {!!city && <Action title="Find restaurants" onPress={() =>
        router.push({ pathname: "/listings", params: { city, kind: "restaurants" } })} />}
      {!!state && <Action title={`Browse ${state} food & recipes`} onPress={() =>
        router.push({ pathname: "/food", params: { state } })} />}
    </>}
    <PlaceConversation active={tab === "chat"} title={title} query={query}
      confirmLocation={signal => confirmChatLocation(place, city, signal)} />
    {tab === "wear" && <>
      <LocalClothing city={city} state={state} />
      {areaMatches && !!hub?.outfits.length ? <TryOnTab accent={G.action} outfits={hub.outfits} city={query.city} destination={state} /> : <>
        <QueryFeedback loading={guide.loading} error={guide.error} retry={guide.refetch}
          empty="No regional outfits are listed for this location." />
        <Action title="Explore Threads of India" onPress={() => router.push({
          pathname: "/feature/[id]",
          params: { id: "wardrobe", ...(city ? { city } : {}), ...(state ? { state } : {}) },
        })} />
      </>}
    </>}
  </JourneyScreen>;
}

function PlaceHistory({ place }: { place: Place }) {
  const history = useApiQuery(signal => getHistory({ placeId: place.id, limit: 8 }, signal), [place.id]);
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>History of {place.name}</Text>
    {!!place.historyBrief && <Text style={s.body}>{place.historyBrief}</Text>}
    {history.data?.items.map(entry => <View key={entry.id} style={guideCard}>
      <Text style={s.secondary}>{[entry.year, entry.era].filter(Boolean).join(" · ")}</Text>
      <Text style={s.heading}>{entry.eventTitle}</Text>
      {!!entry.description && <Text style={s.body}>{entry.description}</Text>}
      <Action title="Read history" onPress={() => router.push(`/history/${entry.id}`)} />
    </View>)}
    <QueryFeedback loading={history.loading} error={history.error} retry={history.refetch} />
  </View>;
}

type NearbyStop = Pick<Place, "id" | "name" | "cityName" | "category"> & { stateName?: string | null; distanceKm?: number };

function NearbyPlaces({ place, city, state, date }: { place: Place | null; city?: string; state?: string; date?: string }) {
  const nearby = useApiQuery<NearbyStop[]>(async signal => {
    if (place && hasCoordinates(place)) {
      const stops = await getNearbyPlaces(place.id, { radiusKm: 10, limit: 6 }, signal);
      if (stops.length) return stops;
    }
    if (!city && !state) return [];
    const { items } = await getPlaces({ city, state, limit: 12 }, signal);
    return items.filter(item => item.id !== place?.id);
  }, [place?.id, city, state]);
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>Places nearby</Text>
    {!!nearby.data?.length && <Text style={s.secondary}>{nearby.data[0].distanceKm !== undefined ?
      "Straight-line distances from this place." : `From the catalog for ${city || state}.`}</Text>}
    {nearby.data?.map(item => <Stop key={item.id} item={item}
      label={[item.cityName, item.category, item.distanceKm !== undefined ? `${item.distanceKm} km` : null].filter(Boolean).join(" · ")}
      open={() => router.push(hubLink({ ...item, stateName: item.stateName ?? null }, date, "overview"))} />)}
    <QueryFeedback loading={nearby.loading} error={nearby.error} retry={nearby.refetch}
      empty={nearby.data?.length ? undefined : "No nearby stops are listed here."} />
    <Action title="Search for another place" onPress={() => router.push("/search")} />
  </View>;
}

function Stop({ item, label, detail, open }: { item: NearbyStop; label: string; detail?: string; open: () => void }) {
  return <Pressable accessibilityLabel={`Open ${item.name}${label ? `, ${label}` : ""}`}
    onPress={open} style={styles.stop}>
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={s.body}>{item.name}</Text>
      {!!label && <Text style={s.secondary}>{label}</Text>}
      {!!detail && <Text style={s.secondary}>{detail}</Text>}
    </View>
    <ChevronRight color={G.action} size={20} />
  </Pressable>;
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: G.line },
  tab: { maxWidth: "100%", borderRadius: 12, borderWidth: 1, borderColor: G.line, justifyContent: "center", padding: 9 },
  activeTab: { backgroundColor: G.action, borderColor: G.action },
  tabText: { ...s.secondary, color: G.action, fontWeight: "700" },
  stop: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderBottomWidth: 1, borderColor: G.line },
});
