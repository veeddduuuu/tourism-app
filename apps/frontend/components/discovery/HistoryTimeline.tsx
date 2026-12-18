import { router } from "expo-router";
import { View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import type { HistoryEntry } from "../../services/endpoints";
import { guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";

export function eventDate({ year, era }: HistoryEntry) {
  const date = year == null ? null : year < 0 ? `${-year} BCE` : String(year);
  const period = era && `${era[0].toUpperCase()}${era.slice(1)} era`;
  return [date, period].filter(Boolean).join(" · ");
}

export default function HistoryTimeline({ entries }: { entries: HistoryEntry[] }) {
  return <View>{entries.map((entry, i) => (
    <View key={entry.id} style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ alignItems: "center", width: 14 }}>
        <View style={{ height: 18, width: 2, backgroundColor: i ? G.edge : undefined }}/>
        <View style={{ width: 14, height: 14, borderRadius: 7, borderColor: G.action, borderWidth: 3, backgroundColor: G.surface }}/>
        {i < entries.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: G.edge }}/>}
      </View>
      <PressableScale onPress={() => router.push(`/history/${entry.id}`)}
        style={{ flex: 1, padding: 16, borderRadius: 16, backgroundColor: G.surface, marginBottom: 12, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[s.secondary, { color: G.emphasis, flexShrink: 1 }]}>{eventDate(entry)}</Text>
          <ChevronRight size={18} color={G.action}/>
        </View>
        <Text style={s.heading}>{entry.eventTitle}</Text>
        {!!entry.description && <Text numberOfLines={3} style={s.body}>{entry.description}</Text>}
      </PressableScale>
    </View>
  ))}</View>;
}
