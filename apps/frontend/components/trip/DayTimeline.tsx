import React, { useState } from "react";
import { Text, View, Linking, StyleSheet, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Action } from "../common/JourneyScreen";
import { Pressable } from "../common/EditorialControls";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { EDITORIAL as E } from "../../constants/colors";
import { FONT_FAMILY as F } from "../../constants/typography";
import { mapsDirections } from "../../lib/tripCompanion";
import { cityForDay } from "../../lib/itineraryStops";
import { schedule, clockTime } from "../../lib/daySchedule";
import type { Place, TripPlan } from "../../services/contracts";
import DayRouteEditor from "./DayRouteEditor";
import { TripMap } from "./TripMap";
import type { MapMarker } from "./tripMapModel";

export default function DayTimeline({
  plan,
  index,
  catalog,
  onOpenHub,
}: {
  plan: TripPlan;
  index: number;
  catalog: Map<string, Place>;
  onOpenHub: (city: string, place?: string, date?: string) => void;
}) {
  const day = plan.itinerary.days[index];
  const city = cityForDay(day, plan.destination);
  const wide = useWindowDimensions().width >= 880;
  const [editing,setEditing]=useState(false);
  const [notes,setNotes]=useState(false);
  const [showMap, setShowMap] = useState(false);
  const [error, setError] = useState("");
  const rows = schedule(plan, day, catalog);
  const markers = rows.flatMap(({ point, stop }, i): MapMarker[] =>
    point
      ? [{ ...point, id: stop.place_id || stop.name, label: String(i + 1), color: E.ink, kind: "stop" }]
      : [],
  );
  const focus = day.date + markers.map((m) => m.id).join(",");
  return (
    <View style={{ gap: 14 }}>
      <View style={s.row}>
        <Pressable onPress={() => onOpenHub(city, undefined, day.date)}>
          <Text style={s.heading}>{day.theme || city}</Text>
          <Text style={s.light}>
            {city} · {plan.budget.currency} {day.estimated_cost.toLocaleString("en-IN")} estimated
          </Text>
        </Pressable>
        <View style={s.row}>
        <Action title={editing?"Close editor":"Edit stops"} onPress={()=>setEditing(!editing)}/>
        {!wide && !!markers.length && (
          <Action title={showMap ? "Timeline" : "Map"} onPress={() => setShowMap(!showMap)} />
        )}
      </View></View>
      {editing && <DayRouteEditor plan={plan} index={index} catalog={catalog} close={()=>setEditing(false)}/>}
      {!!day.weather_note && <Text style={s.light}>{day.weather_note}</Text>}
      <View style={{ flexDirection: wide ? "row" : "column", gap: 16 }}>
        {(wide || !showMap || !markers.length) && (
          <View style={{ gap: 10, minWidth: 0, ...(wide ? { flex: 1 } : {}) }}>
            {rows.map(({ stop, point, place, start, duration, transfer, km, breakTime }, i) => {
              const source = CURATED_BY_ID.get(stop.place_id ?? "")?.image ?? place?.images[0];
              return (
                <View key={i} style={{ gap: 8 }}>
                  {!!transfer && (
                    <Text style={s.light}>
                      ↓ {transfer} min {km === undefined ? "transfer allowance" : "estimated travel"}
                      {breakTime ? "   +   45 min lunch" : ""}
                    </Text>
                  )}
                  <View style={s.card}>
                    <View style={s.row}>
                      <Text style={s.time}>
                        {i + 1} · {start === null ? "Outside available time" : clockTime(start)} · {duration}{" "}
                        min
                      </Text>
                      {stop.locked && <Text style={s.time}>Locked</Text>}
                    </View>
                    <Pressable
                      style={{ flexDirection: "row", gap: 12 }}
                      onPress={() =>
                        stop.place_id
                          ? router.push({ pathname: "/destination/[id]", params: { id: stop.place_id } })
                          : onOpenHub(city, stop.name, day.date)
                      }
                    >
                      {!!source && (
                        <Image
                          source={source}
                          style={{ width: 80, height: 88, borderRadius: 12 }}
                          contentFit="cover"
                        />
                      )}
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={s.place}>{stop.name}</Text>
                        {!!place?.timings && <Text style={s.copy}>{place.timings}</Text>}
                        {place?.entryFee != null && (
                          <Text style={s.copy}>
                            {place.entryFee ? "₹" + place.entryFee + " entry" : "Free entry"}
                          </Text>
                        )}
                        {!point && <Text style={s.copy}>Confirm the location before visiting.</Text>}
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        void Linking.openURL(mapsDirections(point ?? stop.name + ", " + city)).catch(() =>
                          setError("Could not open directions."),
                        )
                      }
                      style={{ justifyContent: "center" }}
                    >
                      <Text style={s.time}>Directions ↗</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
            {!!error && <Text style={s.light}>{error}</Text>}
            {!!rows.length && !!(day.morning || day.afternoon || day.evening) &&
              <Action title={notes?"Hide day notes":"Day notes"} onPress={()=>setNotes(!notes)}/>}
            {(!rows.length || notes) &&
              [day.morning, day.afternoon, day.evening].filter(Boolean).map((text, i) => (
                <Text key={i} style={s.light}>
                  {text}
                </Text>
              ))}
            {!!rows.length && (
              <Text style={s.light}>
                Suggested times use approximate travel distances. Check local traffic and opening hours.
              </Text>
            )}
          </View>
        )}
        {!!markers.length && (wide || showMap) && (
          <View style={wide ? { flex: 1 } : undefined}>
            <TripMap markers={markers} focus={focus} />
            {markers.map((marker) => (
              <Text key={marker.label} style={s.light}>
                {marker.label} · {rows[Number(marker.label) - 1].stop.name}
              </Text>
            ))}
          </View>
        )}
      </View>
      {!!day.meals?.length && <Text style={s.light}>Meals · {day.meals.join(" · ")}</Text>}
      <View style={s.row}>
        <Action
          title="Rain plan"
          onPress={() => router.push({ pathname: "/rain-plan", params: { day: String(index) } })}
        />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  heading: { fontFamily: F.displayBold, fontSize: 24, color: E.paper },
  light: { fontFamily: F.sans, fontSize: 15, lineHeight: 23, color: E.paper },
  card: { backgroundColor: E.card, borderRadius: 18, padding: 16, gap: 10 },
  place: { fontFamily: F.displayBold, fontSize: 21, color: E.ink },
  copy: { color: E.ink, fontSize: 14, lineHeight: 20 },
  time: { fontFamily: F.sansBold, fontSize: 14, color: "#126052" },
});
