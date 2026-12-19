import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { GUIDE as G } from "../../constants/colors";
import type { RankedCard } from "../../lib/explore/feed";
import TripMapCanvas from "../trip/TripMapCanvas";
import type { MapMarker, MapStatus } from "../trip/tripMapModel";
import { Chip } from "./ExploreControls";
import { guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";

export default function ExploreMap({ items, focus }: { items: RankedCard[]; focus: string }) {
  const [status, setStatus] = useState<MapStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [zoom, setZoom] = useState({ step: 0, delta: 0 });
  const markers = useMemo(() => items.flatMap<MapMarker>(({ card }, index) => card.coordinates ?
    [{ ...card.coordinates, id: card.sourceId, label: String(index + 1), kind: "stop", color: G.action }] : []), [items]);

  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setStatus("unavailable"), 8000);
    return () => clearTimeout(timeout);
  }, [status, attempt]);

  if (!markers.length) return <Text style={s.secondary}>No map pins for these results.</Text>;
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={s.heading}>Nearby map</Text>
    <View style={{ height: 250, borderRadius: 16, overflow: "hidden", backgroundColor: G.subtle }}>
      <TripMapCanvas key={attempt} markers={markers} focus={focus} onStatus={setStatus} zoom={zoom} />
    </View>
    <Text accessibilityLiveRegion="polite" style={s.secondary}>
      {status === "unavailable" ? "The street map could not load. Browse the same places in the list." :
        status === "loading" ? "Loading the street map…" : "Map numbers match the places listed below."}
    </Text>
    {status === "unavailable" && <Chip title="Retry map" onPress={() => { setAttempt(attempt + 1); setStatus("loading"); }} />}
    {status === "ready" && <View style={s.row}>
      <Chip title="Zoom out" onPress={() => setZoom({ step: zoom.step + 1, delta: -1 })} />
      <Chip title="Zoom in" onPress={() => setZoom({ step: zoom.step + 1, delta: 1 })} />
      <Text style={s.secondary}>© OpenStreetMap contributors · OpenFreeMap</Text>
    </View>}
  </View>;
}
