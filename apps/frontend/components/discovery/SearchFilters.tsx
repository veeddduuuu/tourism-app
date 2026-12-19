import { useState } from "react";
import { View } from "react-native";
import { MONTHS } from "../../constants/festivalArt";
import { GUIDE as G } from "../../constants/colors";
import type { QueryResult } from "../../hooks/useApiQuery";
import { matchesRegion } from "../../lib/regions";
import type { CatalogState } from "../../services/endpoints/catalog";
import { Action, guideStyles as s, QueryFeedback } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { monthName } from "../festivals/festivalFormat";
import { RegionFilter, styles } from "./Regions";

type Filter = { state?: string; month?: number };

export default function SearchFilters({ value, change, states }: {
  value: Filter; change: (filter: Filter) => void; states: QueryResult<CatalogState[]>;
}) {
  const [open, setOpen] = useState<"state" | "month" | null>(null);
  const [query, setQuery] = useState("");
  const regions = states.data?.filter(region =>
    matchesRegion([region.name, region.region, region.capital].filter(Boolean).join(" "), query)) ?? [];

  function option(label: string, selected: boolean, onPress: () => void) {
    return <PressableScale key={label} accessibilityState={{ selected }} aria-pressed={selected} onPress={onPress}
      style={[styles.line, { paddingHorizontal: 12, borderRadius: 12, backgroundColor: selected ? G.subtle : G.surface }]}>
      <Text style={styles.link}>{label}</Text>
    </PressableScale>;
  }

  return <View style={s.group}>
    <View style={s.row}>
      <Action title={`State · ${value.state ?? "All India"}`}
        onPress={() => { setQuery(""); setOpen(open === "state" ? null : "state"); }} />
      <Action title={`Festival month · ${monthName(value.month) ?? "Any"}`}
        onPress={() => setOpen(open === "month" ? null : "month")} />
      {!!(value.state || value.month) && <Action title="Reset filters" onPress={() => { change({}); setOpen(null); }} />}
    </View>
    {open === "state" && <View style={s.group}>
      <RegionFilter label="Find a state filter" value={query} change={setQuery}
        hint="Filter results by state, territory or capital." />
      {option("All India", !value.state, () => { change({ ...value, state: undefined }); setOpen(null); })}
      <QueryFeedback loading={states.loading} error={states.error} retry={states.refetch}
        empty={!regions.length ? "No matching states or territories." : undefined} />
      {regions.map(region => option(region.name, value.state === region.name, () => {
        change({ ...value, state: region.name }); setOpen(null);
      }))}
    </View>}
    {open === "month" && <View style={s.group}>
      <Text style={s.secondary}>Festival months are approximate. Confirm dates before planning a visit.</Text>
      <View style={s.row}>
        {option("Any month", !value.month, () => { change({ ...value, month: undefined }); setOpen(null); })}
        {MONTHS.map((name, index) => option(name, value.month === index + 1, () => {
          change({ ...value, month: index + 1 }); setOpen(null);
        }))}
      </View>
    </View>}
  </View>;
}
