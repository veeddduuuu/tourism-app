import React, { useState } from "react";
import { Text, View } from "react-native";
import { dayStops, stopKey, reviseDay, routeVersion, type DayStop } from "@aaroh/shared";
import { Action, useJourneyStyles } from "../common/JourneyScreen";
import { Pressable, TextInput } from "../common/EditorialControls";
import type { Place, TripPlan } from "../../services/contracts";
import { getPlaces } from "../../services/endpoints/places";
import { apiPost } from "../../services/http";
import { useApiQuery } from "../../hooks/useApiQuery";
import { schedule } from "../../lib/daySchedule";
import { optimizeRoute } from "../../lib/routeOrder";
import { useAppStore } from "../../stores/appStore";
import { cityForDay } from "../../lib/itineraryStops";

export default function DayRouteEditor({
  plan,
  index,
  catalog,
  close,
}: {
  plan: TripPlan;
  index: number;
  catalog: Map<string, Place>;
  close: () => void;
}) {
  const day = plan.itinerary.days[index];
  const city = cityForDay(day, plan.destination);
  const original = dayStops(day);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [draft, setDraft] = useState(original);
  const [picked, setPicked] = useState<Place[]>([]);
  const [target, setTarget] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const setActivePlan = useAppStore((s) => s.setActivePlan);
  const setSavedPlan = useAppStore((s) => s.setSavedPlan);
  const styles = useJourneyStyles();
  const places = useApiQuery(
    (signal) => getPlaces(query ? { search: query, limit: 12 } : { city, limit: 20 }, signal),
    [city, query],
  );
  const records = new Map(catalog);
  for (const p of picked) records.set(p.id, p);
  const before = schedule(plan, day, records);
  const after = schedule(plan, { ...day, stops: draft, places: [] }, records);
  const travel = (rows: typeof after) => rows.reduce((sum, r) => sum + r.transfer, 0);
  const fees = (rows: typeof after) =>
    rows.every((r) => r.place?.entryFee != null)
      ? rows.reduce((sum, r) => sum + (r.place?.entryFee ?? 0), 0)
      : null;
  const changed = routeVersion(original) !== routeVersion(draft);
  function change(next: DayStop[]) {
    try {
      reviseDay(day, next);
      setDraft(next);
      setTarget(null);
      setNotice("");
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  function move(i: number, by: number) {
    const next = draft.slice();
    [next[i], next[i + by]] = [next[i + by], next[i]];
    change(next);
  }
  function optimize() {
    const route = after.flatMap(({ stop, point }, i) =>
      point ? [{ ...point, id: String(i), name: stop.name, locked: !!stop.locked, timings: null }] : [],
    );
    if (route.length !== draft.length) {
      setNotice("Each stop needs a mapped location to optimise this route.");
      return;
    }
    const ordered = optimizeRoute(route).map((r) => draft[Number(r.id)]);
    if (routeVersion(ordered) === routeVersion(draft)) {
      setNotice("This is already the shortest straight-line route from the first stop with these locks.");
      return;
    }
    change(ordered);
  }
  async function apply() {
    setBusy(true);
    try {
      const days = plan.itinerary.days.slice();
      days[index] = reviseDay(day, draft);
      let next = { ...plan, itinerary: { ...plan.itinerary, days } };
      if (plan.saved_trip_id) {
        const response = await apiPost<{ plan: TripPlan }>("/ai/trip/" + plan.saved_trip_id + "/day-route", {
          index,
          date: day.date,
          expected: routeVersion(original),
          stops: draft.map((s) => ({ key: stopKey(s), locked: !!s.locked })),
        });
        next = { ...response.plan, saved_trip_id: plan.saved_trip_id };
      }
      setSavedPlan(next);
      setActivePlan(next);
      close();
    } catch (e) {
      setNotice((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Edit day {index + 1}</Text>
      {target === null ? (
        <>
          {draft.map((stop, i) => (
            <View key={stopKey(stop)} style={{ gap: 6 }}>
              <Pressable accessibilityLabel={"Options for " + stop.name}
                accessibilityState={{expanded:expanded===stopKey(stop)}}
                onPress={()=>setExpanded(expanded===stopKey(stop)?null:stopKey(stop))}
                style={{flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderColor:"#536083",paddingVertical:10}}>
                <Text style={styles.tag}>{i+1}</Text>
                <Text style={[styles.muted,{flex:1}]}>{stop.name}</Text>
                {stop.locked && <Text style={styles.tag}>Locked</Text>}
                <Text style={styles.muted}>{expanded===stopKey(stop)?"Close":"•••"}</Text>
              </Pressable>
              {expanded===stopKey(stop)&&<View style={styles.row}>
                <Action
                  title={stop.locked ? "Unlock" : "Lock"}
                  disabled={busy}
                  onPress={() => change(draft.map((s, j) => (i === j ? { ...s, locked: !s.locked } : s)))}
                />
                {!stop.locked && (
                  <>
                    {i > 0 && !draft[i - 1].locked && (
                      <Action title="Earlier" disabled={busy} onPress={() => move(i, -1)} />
                    )}
                    {i < draft.length - 1 && !draft[i + 1].locked && (
                      <Action title="Later" disabled={busy} onPress={() => move(i, 1)} />
                    )}
                    <Action title="Replace" disabled={busy} onPress={() => setTarget(i)} />
                    {draft.length > 1 && (
                      <Action
                        title="Remove"
                        disabled={busy}
                        onPress={() => change(draft.filter((_, j) => j !== i))}
                      />
                    )}
                  </>
                )}
              </View>}
            </View>
          ))}
          <View style={styles.row}>
            {draft.length < 8 && (
              <Action title="Add stop" disabled={busy} onPress={() => setTarget(draft.length)} />
            )}
            {draft.length >= 3 && draft.length <= 8 && (
              <Action title="Optimise route" disabled={busy} onPress={optimize} />
            )}
          </View>
          {changed && (
            <>
              <Text style={styles.muted}>
                Estimated transfers · {travel(before)} → {travel(after)} min
              </Text>
              <Text style={styles.muted}>
                {fees(before) === null || fees(after) === null
                  ? "Some entry fees are unknown. Keep the original day budget as a guide."
                  : "Listed entry fees per person · ₹" + fees(before) + " → ₹" + fees(after)}
              </Text>
              {after.filter(row => row.conflict).map(row => (
                <Text key={stopKey(row.stop)} style={styles.muted}>{row.stop.name} · {row.conflict}</Text>
              ))}
            </>
          )}
          <View style={styles.row}>
            <Action
              title="Apply changes"
              variant="primary"
              disabled={busy || !changed}
              onPress={() => void apply()}
            />
            <Action title="Cancel" disabled={busy} onPress={close} />
          </View>
        </>
      ) : (
        <>
          <TextInput
            style={styles.input}
            accessibilityLabel="Find a place"
            value={search}
            onChangeText={setSearch}
            placeholder={"Search places or browse " + city}
            onSubmitEditing={() => setQuery(search.trim())}
          />
          <View style={styles.row}>
            <Action title="Search" onPress={() => setQuery(search.trim())} />
            <Action title="Back to route" onPress={() => setTarget(null)} />
          </View>
          {places.loading ? (
            <Text style={styles.muted}>Finding places…</Text>
          ) : places.error ? (
            <Action title="Retry places" onPress={places.refetch} />
          ) : !places.data?.items.length ? (
            <Text style={styles.muted}>Try searching by landmark name.</Text>
          ) : (
            places.data.items.map((p) => (
              <Action
                key={p.id}
                title={p.name + " · " + (p.cityName ?? "")}
                disabled={draft.some((s) => s.place_id === p.id)}
                onPress={() => {
                  const next = draft.slice();
                  next[target] = {
                    name: p.name,
                    place_id: p.id,
                    lat: p.lat,
                    lng: p.lng,
                    category: p.category,
                    from_catalog: true,
                  };
                  setPicked([...picked, p]);
                  change(next);
                }}
              />
            ))
          )}
        </>
      )}
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          {notice}
        </Text>
      )}
    </View>
  );
}
