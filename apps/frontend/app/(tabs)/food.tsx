import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Text from "../../components/common/ReadableText";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import { Choice, RegionPicker } from "../../components/discovery/CultureControls";
import { RegionFilter } from "../../components/discovery/Regions";
import FoodCard, { dishPhoto } from "../../components/cards/FoodCard";
import { getFoods, type Food, type FoodsQuery } from "../../services/endpoints";
import { getCatalogStates } from "../../services/endpoints/catalog";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

type Diet = "all" | "veg" | "non-veg" | "vegan" | "sweet";

const DIETS: { key: Diet; label: string; a11y: string }[] = [
  { key: "all", label: "All", a11y: "All dishes" },
  { key: "veg", label: "Veg", a11y: "Vegetarian dishes" },
  { key: "non-veg", label: "Non-veg", a11y: "Non-vegetarian dishes" },
  { key: "vegan", label: "Vegan", a11y: "Vegan dishes" },
  { key: "sweet", label: "Sweets", a11y: "Sweet dishes" },
];

const PAGE_SIZE = 20;

export default function FoodScreen() {
  const {state} = useLocalSearchParams<{state?:string}>();
  const selectedState = useAppStore((s) => s.destinationState);
  const destinationState = state || selectedState;

  const [stateName, setStateName] = useState<string | null>(destinationState);
  const [diet, setDiet] = useState<Diet>("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: Food[]; total: number }>({
    items: [],
    total: 0,
  });

  // Follow the destination picked elsewhere in the app.
  useEffect(() => {
    setStateName(destinationState);
    setPage(1);
  }, [destinationState]);

  // Search runs on the server so it covers every page, not just loaded ones.
  useEffect(() => {
    const q = query.trim();
    if (q === search) return;
    const timer = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => {
      const params: FoodsQuery = { page, limit: PAGE_SIZE };
      if (stateName) params.state = stateName;
      if (diet !== "all") params.category = diet;
      if (search) params.search = search;
      return getFoods(params, signal);
    },
    [stateName, diet, search, page]
  );

  // Page 1 replaces the list; later pages append (deduped by id).
  useEffect(() => {
    if (!data) return;
    setList((prev) => {
      if (data.page <= 1) return { items: data.items, total: data.total };
      const seen = new Set(prev.items.map((f) => f.id));
      return {
        items: [...prev.items, ...data.items.filter((f) => !seen.has(f.id))],
        total: data.total,
      };
    });
  }, [data]);

  // Fetch the complete regional directory, not regions in the first 50 foods.
  const directory = useApiQuery(
    (signal) => getCatalogStates(signal),
    []
  );

  const stateOptions = useMemo(() => {
    const names = new Set<string>();
    for (const state of directory.data ?? []) names.add(state.name);
    for (const f of list.items) if (f.stateName) names.add(f.stateName);
    if (stateName) names.add(stateName);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [directory.data, list.items, stateName]);

  // Read page 1 straight from `data` so a filter change never flashes the
  // previous filter's list while the effect above catches up.
  const shown = data && data.page <= 1 ? data.items : list.items;
  const total = data ? data.total : list.total;
  const firstLoad = page === 1 && loading;
  const firstError = page === 1 && !loading && error;
  const items = firstLoad || firstError ? [] : shown;
  const hasMore = shown.length < total;
  const filtered = stateName !== null || diet !== "all" || search !== "";

  const pickState = (next: string | null) => {
    if (next === stateName) return;
    setStateName(next);
    setPage(1);
  };

  const pickDiet = (next: Diet) => {
    if (next === diet) return;
    setDiet(next);
    setPage(1);
  };

  const clearFilters = () => {
    setStateName(null);
    setDiet("all");
    setQuery("");
    setSearch("");
    setPage(1);
  };

  const pending = query.trim() !== search;
  const visible = pending ? [] : items;
  // Feature one photographed dish without reshuffling the list on pagination.
  const cover = visible.slice(0, PAGE_SIZE).find(dishPhoto);
  return <JourneyScreen light aboveTabBar title="Food & recipes" parent="/explore">
    <View style={s.group}>
      <RegionFilter label="Search dishes" value={query} change={setQuery}
        submit={() => { setPage(1); setSearch(query.trim()); }}
        hint="Search by dish name, or choose a diet to narrow the list." />
      <RegionPicker names={stateOptions} value={stateName} change={pickState}
        retry={directory.error && !error ? directory.refetch : undefined} />
      <View style={s.row}>
        {DIETS.map(item => <Choice key={item.key} label={item.a11y} selected={diet === item.key}
          onPress={() => pickDiet(item.key)}>{item.label}</Choice>)}
      </View>
      {filtered && <Action title="Clear filters" onPress={clearFilters} />}
      <Action title="Nearby restaurants" onPress={() => router.push({ pathname: "/listings", params: { kind: "restaurants" } })} />
    </View>
    {!!visible.length && <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.heading}>
      {total} {total === 1 ? "dish" : "dishes"}
    </Text>}
    {cover && <FoodCard key={cover.id} item={cover} />}
    {visible.map(item => item !== cover && <FoodCard key={item.id} item={item} />)}
    <QueryFeedback loading={pending || loading} error={error} retry={() => {
      refetch();
      if (directory.error) directory.refetch();
    }} empty={!visible.length ? "No dishes match these filters" : undefined} />
    {!loading && !pending && !error && hasMore &&
      <Action title={`Load more dishes, ${shown.length} of ${total} shown`} onPress={() => setPage(p => p + 1)} />}
  </JourneyScreen>;
}
