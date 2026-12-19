import { router } from "expo-router";
import { Image, PanResponder, View } from "react-native";
import { useMemo, useRef, useState } from "react";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { GUIDE as G } from "../../constants/colors";
import { formatHistoryYear } from "../../lib/historyReader";
import type { HistoryEntry } from "../../services/endpoints";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";

export function eventDate({ year, era }: HistoryEntry) {
  return formatHistoryYear(year, era);
}

export default function HistoryTimeline({ entries }: { entries: HistoryEntry[] }) {
  const [index, setIndex] = useState(0);
  const current = Math.min(index, entries.length - 1);
  const entry = entries[current];
  const currentRef = useRef(current);
  currentRef.current = current;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 20 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx < -35 && currentRef.current < entries.length - 1) {
            setIndex(currentRef.current + 1);
          } else if (gesture.dx > 35 && currentRef.current > 0) {
            setIndex(currentRef.current - 1);
          }
        },
      }),
    [entries.length]
  );

  if (!entry) return null;
  const photo = entry.placeId ? CURATED_BY_ID.get(entry.placeId) : undefined;
  return (
    <View
      {...panResponder.panHandlers}
      style={{ backgroundColor: G.surface, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: G.line }}
    >
      <PressableScale key={entry.id} onPress={() => router.push(`/history/${entry.id}`)} style={{ gap: 10 }}>
        {photo && (
          <Image
            source={photo.image}
            accessibilityLabel={photo.place}
            style={{ width: "100%", height: 190, borderRadius: 14 }}
          />
        )}
        <View style={{ backgroundColor: G.subtle, borderRadius: 14, padding: 16, gap: 8 }}>
          <Text style={[s.heading, { color: G.emphasis }]}>{eventDate(entry) || entry.placeName}</Text>
          <View style={{ height: 4, backgroundColor: G.line }}>
            <View style={{ height: 4, backgroundColor: G.action, width: `${(100 * (current + 1)) / entries.length}%` }} />
          </View>
        </View>
        <Text accessibilityLiveRegion="polite" style={s.heading}>
          {entry.eventTitle}
        </Text>
        {!!entry.description && (
          <Text numberOfLines={3} style={s.body}>
            {entry.description}
          </Text>
        )}
        <Text style={[s.body, { color: G.action }]}>Read the story →</Text>
      </PressableScale>
      {photo && (
        <Action title={`Photo · ${photo.author} · ${photo.license}`} onPress={() => router.push("/credits")} />
      )}
      <View style={[s.row, { alignItems: "center", justifyContent: "space-between" }]}>
        <Action title="Previous" disabled={!current} onPress={() => setIndex(current - 1)} />
        <Text style={s.secondary}>
          {current + 1} / {entries.length}
        </Text>
        <Action title="Next" disabled={current === entries.length - 1} onPress={() => setIndex(current + 1)} />
      </View>
    </View>
  );
}
