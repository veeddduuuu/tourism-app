import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import { RegionCard, RegionFilter } from "../components/discovery/Regions";
import { useApiQuery } from "../hooks/useApiQuery";
import { getCatalogStates } from "../services/endpoints/catalog";
import { matchesRegion } from "../lib/regions";

export default function StatesScreen() {
  const { t } = useAppLanguage();
  const result = useApiQuery(getCatalogStates);
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === "string" ? params.q : "");
  const items = result.data?.filter(state => matchesRegion([state.name, state.region, state.capital].join(" "), query));
  return <JourneyScreen light title={t("screenStatesTerritories")} parent="/explore">
    <RegionFilter value={query} change={setQuery} label={t("screenFilterStatesByNameRegionOrCapital")}
      hint={t("screenChooseAStateOrTerritoryToSee")} />
    <Action title={t("screenExploreOnMap")} onPress={() => router.push({ pathname: "/map", params: query.trim() ? { q: query, view: "List" } : {} })} />
    <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch}
      empty={!items?.length ? t("screenNoRegionsFoundTryADifferentName") : undefined} />
    <View style={s.row}>{items?.map(region => <RegionCard key={region.id} region={region} />)}</View>
  </JourneyScreen>;
}
