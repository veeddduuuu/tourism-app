import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { Choice } from "../../components/discovery/CultureControls";
import HistoryTimeline from "../../components/discovery/HistoryTimeline";
import {
  getHistory,
  type HistoryEntry,
  type HistoryPeriod,
} from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const PERIODS: { key: HistoryPeriod; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ancient", label: "Ancient" },
  { key: "medieval", label: "Medieval" },
  { key: "modern", label: "Modern" },
];

const PAGE_SIZE = 20;

export default function HistoryScreen() {
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: HistoryEntry[]; total: number }>({
    items: [],
    total: 0,
  });

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getHistory({ period, page, limit: PAGE_SIZE }, signal),
    [period, page]
  );

  // Page 1 replaces the list; later pages append (deduped by id).
  useEffect(() => {
    if (!data) return;
    setList((prev) => {
      if (data.page <= 1) return { items: data.items, total: data.total };
      const seen = new Set(prev.items.map((h) => h.id));
      return {
        items: [...prev.items, ...data.items.filter((h) => !seen.has(h.id))],
        total: data.total,
      };
    });
  }, [data]);

  // Read page 1 straight from `data` so switching period never flashes the
  // previous period's entries while the effect above catches up.
  const shown = data && data.page <= 1 ? data.items : list.items;
  const total = data ? data.total : list.total;

  return (
    <JourneyScreen light aboveTabBar parent="/explore" title="A Journey Through Time">
      <Action title="Taj Mahal · Then & now" onPress={() => router.push("/monument-time")} />
      <View style={s.group}>
        <Text style={s.heading}>Choose an era</Text>
        <View style={s.row}>
          {PERIODS.map(({ key, label }) => (
            <Choice key={key} label={key === "all" ? "All periods" : label + " period"}
              selected={period === key} onPress={() => {
                if (period !== key) {
                  setPeriod(key);
                  setPage(1);
                }
              }}>{label}</Choice>
          ))}
        </View>
      </View>
      {(page > 1 || (!loading && !error)) && shown.length > 0 && (
        <View style={s.group}>
          <Text style={s.secondary} accessibilityLiveRegion="polite">{shown.length} of {total} events</Text>
          <HistoryTimeline key={period} entries={shown} />
        </View>
      )}
      <QueryFeedback loading={loading} error={error} retry={refetch}
        empty={!shown.length ? "No events here yet. Try another era." : undefined} />
      {!loading && !error && shown.length < total &&
        <Action title="Load more" onPress={() => setPage(page + 1)} />}
    </JourneyScreen>
  );
}
