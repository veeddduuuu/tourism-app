import LocalizedTravelText from "../language/LocalizedTravelText";
import { useTripTracking } from '../../providers/TripTrackingProvider';
import { useState } from "react";
import { View, Linking, StyleSheet } from "react-native";
import { router } from "expo-router";
import { ChevronRight, Map as MapIcon, SlidersHorizontal, TriangleAlert } from "lucide-react-native";
import LocalClothing from "../place/LocalClothing";
import { Action } from "../common/JourneyScreen";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { mapsDirections } from "../../lib/tripCompanion";
import { cityForDay } from "../../lib/itineraryStops";
import { schedule, clockTime } from "../../lib/daySchedule";
import type { Place, TripPlan } from "../../services/contracts";
import { desk } from "./PlanningDesk";
import { TripMap } from "./TripMap";
import type { MapMarker } from "./tripMapModel";

export default function DayTimeline({ plan, index, catalog, onOpenHub, onEdit }: {
  plan: TripPlan; index: number; catalog: Map<string, Place>;
  onEdit: () => void;
  onOpenHub: (city: string, place?: string, date?: string) => void;
}) {
  const day = plan.itinerary.days[index];
  const city = cityForDay(day, plan.destination);
  const [notes, setNotes] = useState(false);
  const [details, setDetails] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [error, setError] = useState("");
  const { journey } = useTripTracking();
  const rows = schedule(plan, day, catalog, journey?.timings?.[day.date]);
  const markers = rows.flatMap(({ point, stop }, i): MapMarker[] =>
    point ? [{ ...point, id: stop.place_id || stop.name, label: String(i + 1), color: G.action, kind: "stop" }] : []);
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={s.heading}>{day.theme || city}</Text>
      <View style={s.row}>
        <Pressable accessibilityLabel="Map" accessibilityState={{ expanded: showMap }} aria-expanded={showMap}
          onPress={() => setShowMap(!showMap)} style={s.row}>
          <MapIcon size={20} color={G.action} /><Text style={s.link}>Map</Text>
        </Pressable>
        <Pressable accessibilityLabel="Edit stops" onPress={onEdit} style={s.row}>
          <SlidersHorizontal size={20} color={G.action} /><Text style={s.link}>Edit stops</Text>
        </Pressable>
      </View>
      {showMap && <View style={desk.surface}>
        {markers.length ? <>
          <TripMap markers={markers} focus={day.date + markers.map(marker => marker.id).join(",")} />
          {markers.map(marker => <Text key={marker.label} style={desk.note}>
            {marker.label} · {rows[Number(marker.label) - 1].stop.name}
          </Text>)}
        </> : <Text style={desk.note}>This day has no stops with a mapped location.</Text>}
      </View>}
      {!!day.weather_note && <LocalizedTravelText text={day.weather_note} style={desk.note} />}
      {rows.map(({ stop, point, place, start, conflict, duration, transfer, km, breakTime }, i) => (
        <View key={i} style={s.stop}>
          <View pointerEvents="none" style={s.spine} />
          <View pointerEvents="none" style={[s.dot, !!conflict && { borderColor: G.warning }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Pressable accessibilityRole="link" accessibilityLabel={"Open " + stop.name}
              onPress={() => stop.place_id ? router.push({ pathname: "/destination/[id]", params: { id: stop.place_id } })
                : onOpenHub(city, stop.name, day.date)} style={[s.row, { flexWrap: "nowrap" }]}>
              <View style={{ flex: 1 }}>
                <Text style={desk.note}>{start === null ? "Unscheduled" : `${clockTime(start)} · ${duration} min`}
                  {stop.locked ? " · Locked" : ""}</Text>
                <Text style={desk.label}>{stop.name}</Text>
              </View>
              <ChevronRight size={18} color={G.action} />
            </Pressable>
            {!!conflict && <View style={s.warning}>
              <TriangleAlert size={19} color={G.warning} /><Text style={[desk.note, { flex: 1, color: G.warning }]}>{conflict}</Text>
            </View>}
            {!!transfer && <Text style={desk.note}>{transfer} min {km === undefined ? "transfer allowance" : "estimated travel"}
              {breakTime ? " · 45 min lunch" : ""}</Text>}
            <Pressable accessibilityLabel={"Visit details for " + stop.name}
              accessibilityState={{ expanded: details === i }} aria-expanded={details === i}
              onPress={() => { setDetails(details === i ? null : i); setError(""); }}>
              <Text style={s.link}>{details === i ? "Hide visit details" : "Visit details"}</Text>
            </Pressable>
            {details === i && <View style={desk.surface}>
              {!!place?.timings && <Text style={desk.note}>{place.timings}</Text>}
              {place?.entryFee != null && <Text style={desk.note}>{place.entryFee ? "₹" + place.entryFee + " entry" : "Free entry"}</Text>}
              {!point && <Text style={desk.note}>Confirm the location before visiting.</Text>}
              <Action title="Directions" onPress={() => void Linking.openURL(mapsDirections(point ?? stop.name + ", " + city))
                .catch(() => setError("Couldn’t open directions."))} />
              {/\b(textiles?|sarees?|saris?|weav\w*|handlooms?|markets?|bazaars?|shopping)\b/i.test([stop.name, place?.category].join(" ")) &&
                <LocalClothing city={place?.cityName || city} state={place?.stateName} />}
              {!!error && <Text accessibilityRole="alert" style={desk.note}>{error}</Text>}
            </View>}
          </View>
        </View>
      ))}
      <View style={s.row}>
        {!!(day.morning || day.afternoon || day.evening || day.meals?.length) &&
          <Action title={notes ? "Hide day notes" : "Day notes"} onPress={() => setNotes(!notes)} />}
        <Action title="Rain plan" onPress={() => router.push({ pathname: "/rain-plan", params: { day: String(index) } })} />
      </View>
      {(notes || !rows.length) && <>
        <LocalizedTravelText text={[day.morning, day.afternoon, day.evening].filter(Boolean).join("\n\n")} style={desk.note} />
        {!!day.meals?.length && <Text style={desk.note}>Meals · {day.meals.join(" · ")}</Text>}
        <Action title={"Explore " + city} onPress={() => onOpenHub(city, undefined, day.date)} />
      </>}
    </View>
  );
}

const s = StyleSheet.create({
  heading: { ...desk.label, fontSize: 22, lineHeight: 29 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  stop: { flexDirection: "row", position: "relative", paddingLeft: 20 },
  spine: { position: "absolute", left: 5, top: 16, bottom: -22, width: 1, backgroundColor: G.edge },
  dot: { position: "absolute", left: 0, top: 13, width: 11, height: 11,
    borderRadius: 6, backgroundColor: G.canvas, borderWidth: 2, borderColor: G.action },
  link: { ...desk.note, color: G.action, fontFamily: desk.label.fontFamily, paddingVertical: 6 },
  warning: { flexDirection: "row", gap: 6, alignItems: "center", padding: 8, borderRadius: 9, backgroundColor: "#FAEDD5" },
});
