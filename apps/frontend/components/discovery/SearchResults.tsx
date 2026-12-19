import { useState, type ReactNode } from "react";
import { View, StyleSheet } from "react-native";
import { router, type Href } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { useApiQuery, type QueryResult } from "../../hooks/useApiQuery";
import { matchStories, pageOf, readHistory, SEARCH_PAGE_SIZE as limit, storyPlaces } from "../../lib/discovery/catalog";
import { matchesRegion } from "../../lib/regions";
import type { Paginated } from "../../services/contracts";
import { ApiError } from "../../services/http";
import type { CatalogState } from "../../services/endpoints/catalog";
import { getFestivals } from "../../services/endpoints/festivals";
import { getFoods } from "../../services/endpoints/foods";
import { getPlaces } from "../../services/endpoints/places";
import { monthName, regionLabel } from "../festivals/festivalFormat";
import { Action, guideStyles as s, QueryFeedback } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { RegionCard } from "./Regions";

type ResultPage<T> = QueryResult<Paginated<T>> & { page: number; setPage: (page: number) => void };

function useResultPage<T extends { id: string }>(
  fetchPage: (page: number, signal: AbortSignal) => Promise<Paginated<T>>,
  enabled = true,
): ResultPage<T> {
  const [page, setPage] = useState(1);
  const result = useApiQuery(async signal => {
    if (!enabled) return null;
    const data = await fetchPage(page, signal);
    if (data.page !== page || !Number.isInteger(data.total) ||
        !Array.isArray(data.items) || data.items.some(item => typeof item?.id !== "string")) {
      throw new ApiError("Unexpected catalog response", 200, { code: "unexpected_response" });
    }
    return data;
  }, [page, enabled]);
  return { ...result, data: result.data?.page === page ? result.data : null, page, setPage };
}


function ResultSection<T extends { id: string }>({
  title, result, render,
}: {
  title: string;
  result: ResultPage<T>;
  render: (item: T) => ReactNode;
}) {
  const { data, loading, error, page, setPage, refetch } = result;
  if (!loading && !error && !data?.total && page === 1) return null;
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>{title}{data?.total ? ` · ${data.total}` : ""}</Text>
    <QueryFeedback loading={loading} error={error} retry={refetch}
      empty={data && !data.items.length ? "No results on this page." : undefined} />
    <View style={s.row}>
      {page > 1 && <Action title={`Previous ${title.toLowerCase()}`} onPress={() => setPage(page - 1)} />}
      {!!data && page * limit < data.total &&
        <Action title={`Next ${title.toLowerCase()}`} onPress={() => setPage(page + 1)} />}
    </View>
    {data?.items.map(item => <View key={item.id}>{render(item)}</View>)}
  </View>;
}

function ResultRow({ name, subtitle, href, label }: { name: string; subtitle: string; href: Href; label?: string }) {
  return <PressableScale accessibilityLabel={label ?? `Open ${[name, subtitle].filter(Boolean).join(", ")}`} style={styles.item} onPress={() => router.push(href)}>
    <View style={styles.copy}>
      <Text style={styles.name}>{name}</Text>
      {!!subtitle && <Text style={s.secondary}>{subtitle}</Text>}
    </View>
    <ArrowUpRight color={G.action} size={20} />
  </PressableScale>;
}

/** The screen keys this component by the submitted search and filters so pages belong to that result set. */
export default function SearchResults({
  query, state, month, directory, hasCities,
}: { query: string; state?: string; month?: number; directory: QueryResult<CatalogState[]>; hasCities: boolean }) {
  const festivalOnly = !!month && !query && !state;
  const places = useResultPage((page, signal) => getPlaces({ state, search: query, page, limit }, signal), !festivalOnly);
  const placeItems = places.data?.items ?? [];
  const exact = placeItems.find(item => item.name.toLowerCase() === query.toLowerCase());
  const orderedPlaces = exact ? [exact, ...placeItems.filter(item => item.id !== exact.id)] : placeItems;
  const foods = useResultPage((page, signal) => getFoods({ state, search: query, page, limit }, signal), !festivalOnly);
  const festivals = useResultPage((page, signal) => getFestivals({ state, month, search: query, page, limit }, signal));
  const [storyPage, setStoryPage] = useState(1);
  const stories = useApiQuery(async signal => {
    if (festivalOnly) return [];
    const matches = matchStories(await readHistory(signal), query);
    if (!state) return matches;
    const linked = await storyPlaces(matches, state, signal);
    return matches.filter(entry => entry.placeId && linked.has(entry.placeId));
  });
  const regions = festivalOnly ? [] : directory.data?.filter(region => (!state || region.name === state) &&
    matchesRegion([region.name, region.capital, region.region].filter(Boolean).join(" "), query)) ?? [];
  const requests = festivalOnly ? [festivals] : [places, foods, festivals, stories, directory];
  const empty = !hasCities && requests.every(result => !result.loading && !result.error) && !regions.length &&
    !stories.data?.length && (festivalOnly ? [festivals] : [places, foods, festivals]).every(result => result.data?.total === 0);

  return <>
    {!festivalOnly && directory.error && <QueryFeedback loading={directory.loading} error={directory.error} retry={directory.refetch} />}
    {empty && <QueryFeedback loading={false} error={null} retry={() => {}}
      empty={query ? `No matches for “${query}”. Try another spelling or change your filters.` : "No matches with these filters."} />}
    {!!regions.length && <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>Regions · {regions.length}</Text>
      <View style={s.row}>{regions.map(region => <RegionCard compact key={region.id} region={region} />)}</View>
    </View>}
    {!festivalOnly && <ResultSection title="Places" result={{
      ...places, data: places.data && { ...places.data, items: orderedPlaces },
    }} render={place => <ResultRow name={place.name} label={`View details for ${place.name}`}
      subtitle={[place.cityName, place.stateName, place.category].filter(Boolean).join(" · ")}
      href={{ pathname: "/destination/[id]", params: { id: place.id } }} />} />}
    {!festivalOnly && <ResultSection title="Food & recipes" result={foods} render={food => <ResultRow name={food.name}
      subtitle={[food.stateName, food.category].filter(Boolean).join(" · ")}
      href={{ pathname: "/food/[id]", params: { id: food.id } }} />} />}
    <ResultSection title="Festivals" result={festivals} render={festival => <ResultRow name={festival.name}
      subtitle={[regionLabel(festival), monthName(festival.month) && `Usually in ${monthName(festival.month)}`].filter(Boolean).join(" · ")}
      href={{ pathname: "/festival/[id]", params: { id: festival.id } }} />} />
    <ResultSection title="Stories" result={{
      ...stories, data: stories.data && pageOf(stories.data, storyPage), page: storyPage, setPage: setStoryPage,
    }} render={story => <ResultRow name={story.eventTitle}
      subtitle={story.placeName ?? ""} href={{ pathname: "/history/[id]", params: { id: story.id } }} />} />
  </>;
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", alignItems: "center", gap: 16, padding: 16,
    borderBottomWidth: 1, borderColor: G.line, backgroundColor: G.surface, borderRadius: 14 },
  copy: { flex: 1, gap: 4 },
  name: { ...typeStyles.action, color: G.text },
});
