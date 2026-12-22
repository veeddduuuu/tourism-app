import LocalizedTravelText from "../components/language/LocalizedTravelText";
import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useRef, useState } from "react";
import { Keyboard, View, type ScrollView } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import { PlacePreviewCard } from "../components/common/PlaceCarousel";
import Text from "../components/common/ReadableText";
import { PlanHere, RegionFilter } from "../components/discovery/Regions";
import { useApiQuery } from "../hooks/useApiQuery";
import { getPlaces } from "../services/endpoints/places";
import { getCatalogStates } from "../services/endpoints/catalog";
import { useAppStore } from "../stores/appStore";

const limit = 20;

export default function StateScreen() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ name?: string; place?: string }>();
  const name = typeof params.name === "string" ? params.name.trim() : "";
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(typeof params.place === "string" ? params.place : "");
  const [draft, setDraft] = useState(search);
  const scroll = useRef<ScrollView>(null);
  const setDestination = useAppStore(store => store.setDestinationState);
  const states = useApiQuery(getCatalogStates);
  const region = states.data?.find(state => state.name === name);
  const facts = [region?.capital, region?.bestSeason && `Best season: ${region.bestSeason}`, region?.language].filter(Boolean);
  const key = JSON.stringify([name, search, page]);
  const result = useApiQuery(async signal => name ?
    { ...await getPlaces({ state: name, search, page, limit }, signal), key } : null, [key]);
  const data = result.data?.key === key ? result.data : null;
  function submit() {
    Keyboard.dismiss();
    setSearch(draft.trim());
    setPage(1);
  }
  function move(next: number) {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  return <JourneyScreen light scrollRef={scroll} title={name || t("screenStatesTerritories")} parent="/states">
    {!name ? <Action title={t("screenBrowseStates")} onPress={() => router.replace("/states")} /> : <>
      <View style={s.group}>
        {!!region?.description && <LocalizedTravelText text={region.description} style={s.body} />}
        {!!facts.length && <Text style={s.secondary}>{facts.join(" · ")}</Text>}
        <View style={s.row}>
          <PlanHere name={name} />
          <Action title={t("screenShowOnMap")} onPress={() => router.push({
            pathname: "/map", params: { selected: name, ...(search ? { place: search } : {}) },
          })} />
        </View>
      </View>
      <View style={s.group}>
        <RegionFilter label={`Find places in ${name}`} value={draft} change={value => {
          setDraft(value);
          if (!value.trim()) { setSearch(""); setPage(1); }
        }} submit={submit} hint={t("screenFilterThisRegionSPlacesByName")} />
        <View style={s.row}><Action title={t("screenFindPlaces")} onPress={submit} /></View>
      </View>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.heading}>
        Places to visit{data?.total ? ` · ${(page - 1) * limit + 1}–${Math.min(page * limit, data.total)} of ${data.total}` : ""}
      </Text>
      <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch}
        empty={data && !data.items.length ? (search ? `No places match “${search}”.` : t("screenNoPlacesAvailableInThisRegionYet")) : undefined} />
      {!!data && !data.items.length && <Action title={t("screenBrowseStates")} onPress={() => router.push("/states")} />}
      <View style={s.row}>{data?.items.map(place => <View key={place.id} style={{ flexGrow: 1, flexBasis: 280, minWidth: 0, maxWidth: "100%" }}>
        <PlacePreviewCard light place={{ id: place.id, name: place.name, cityName: place.cityName,
          category: place.category, images: place.images, historyBrief: place.historyBrief }} />
      </View>)}</View>
      <View style={s.row}>
        {page > 1 && <Action title={t("screenPreviousPlaces")} onPress={() => move(page - 1)} />}
        {data && page * limit < data.total && <Action title={t("screenNextPlaces")} onPress={() => move(page + 1)} />}
      </View>
      <Text style={s.heading}>More in {name}</Text>
      <View style={s.row}>
        <Action title={t("screenRegionalFood")} onPress={() => { setDestination(name); router.push("/(tabs)/food"); }} />
        <Action title={t("screenFestivals")} onPress={() => router.push({ pathname: "/(tabs)/festivals", params: { state: name } })} />
        <Action title={t("screenHearTheStory")} onPress={() => router.push({ pathname: "/story", params: { state: name } })} />
        <Action title={t("screenWatchVideos")} onPress={() => router.push({ pathname: "/videos", params: { state: name } })} />
        <Action title={t("screenShortOutings")} onPress={() => router.push({ pathname: "/outings", params: { state: name } })} />
        <Action title={t("screenAarohTrails")} onPress={() => router.push({ pathname: "/trails", params: { state: name } })} />
      </View>
    </>}
  </JourneyScreen>;
}
