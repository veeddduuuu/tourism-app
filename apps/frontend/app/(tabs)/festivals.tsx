import { useEffect, useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { RegionPicker } from "../../components/discovery/CultureControls";
import { getCatalogStates } from "../../services/endpoints/catalog";
import FestivalCard from "../../components/cards/FestivalCard";
import MonthSelector from "../../components/festivals/MonthSelector";
import {
  durationLabel,
  festivalImage,
  monthName,
  regionLabel,
} from "../../components/festivals/festivalFormat";
import { getFestivals, type Festival } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const LIMIT = 50;

function toCard(f: Festival) {
  return {
    id: f.id,
    name: f.name,
    state: regionLabel(f),
    month: monthName(f.month) ?? "",
    duration: durationLabel(f.durationDays) ?? undefined,
    description: f.description ?? "",
    image: { uri: festivalImage(f.name) },
  };
}

// Calendar order: by month (unknown months last), then by name.
function byMonthThenName(a: Festival, b: Festival) {
  return (a.month ?? 13) - (b.month ?? 13) || a.name.localeCompare(b.name);
}

export default function FestivalsScreen() {
  const params = useLocalSearchParams<{state?:string}>();
  const initial = typeof params.state === "string" ? params.state : null;
  const [state, setState] = useState(initial);
  // Default to the current month; null means every month.
  const [month, setMonth] = useState<number | null>(() => state ? null : new Date().getMonth() + 1);

  const directory = useApiQuery(getCatalogStates);
  useEffect(() => {
    setState(initial);
    if (initial) setMonth(null);
  }, [initial]);
  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getFestivals({ month: month ?? undefined, state: state ?? undefined, limit: LIMIT }, signal),
    [month, state]
  );

  const items = useMemo(
    () => {
      // Legacy seed rows can repeat a curated national celebration. Group only
      // identical names and regions in this view, keeping all database rows.
      const unique = new Map<string, Festival>();
      for (const festival of data?.items ?? []) {
        const key = `${festival.name.trim().toLowerCase()}|${festival.stateId ?? 'national'}`;
        const prior = unique.get(key);
        if (!prior || (festival.description?.length ?? 0) > (prior.description?.length ?? 0)) unique.set(key, festival);
      }
      return [...unique.values()].sort(byMonthThenName).map(toCard);
    },
    [data]
  );

  const selectedName = monthName(month);
  const filtered = !!state || month !== null;
  return <JourneyScreen light aboveTabBar title="Festival calendar" parent="/explore">
    <MonthSelector value={month} onChange={setMonth} />
    <RegionPicker value={state} change={setState} names={directory.data?.map(item => item.name) ?? []}
      retry={directory.error && !error ? directory.refetch : undefined} />
    <Action title="My festival reminders" onPress={() => router.push("/reminders")} />
    <Text style={s.heading} accessibilityRole="header">{selectedName ? `During ${selectedName}` : "All months"}</Text>
    <Text style={s.secondary}>Months are seasonal guides. Exact dates can change each year.</Text>
    <QueryFeedback loading={loading} error={error} retry={() => {
      refetch();
      if (directory.error) directory.refetch();
    }} empty={!items.length ? "No festivals found for this selection." : undefined} />
    {!loading && !error && <>
      {!items.length && filtered && <Action title="Clear filters" onPress={() => { setState(null); setMonth(null); }} />}
      {items.map(item => <FestivalCard key={item.id} item={item} light />)}
      {data && data.total > data.items.length && <Text style={s.body}>Choose a month or region to narrow the results.</Text>}
    </>}
  </JourneyScreen>;
}
