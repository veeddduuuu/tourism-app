import { useTripVisits } from '../../hooks/useTripVisits';
import { tripStops } from '../../lib/tripCompanion';
import { RouteEstimates } from './RouteEstimates';
import { useRef, useState } from "react";
import { View } from "react-native";
import { dayStops, stopKey, reviseDay, routeVersion, type DayStop } from "@aaroh/shared";
import { Action } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { ChevronDown, Lock, TriangleAlert } from "lucide-react-native";
import { PlanningDesk, DeskButton, desk } from "./PlanningDesk";
import { GUIDE as G } from "../../constants/colors";
import { Pressable, TextInput } from "../common/EditorialControls";
import type { Place, TripPlan } from "../../services/contracts";
import { getPlaces } from "../../services/endpoints/places";
import { apiPost } from "../../services/http";
import { useApiQuery } from "../../hooks/useApiQuery";
import { schedule, clockTime } from "../../lib/daySchedule";
import { optimizeRoute } from "../../lib/routeOrder";
import { appStore, useAppStore } from "../../stores/appStore";
import { cityForDay } from "../../lib/itineraryStops";

export default function DayRouteEditor({
  plan,
  index,
  catalog,
  close,
  onBusyChange,
  onApplied,
}: {
  plan: TripPlan;
  index: number;
  catalog: Map<string, Place>;
  close: () => void;
  onBusyChange: (busy: boolean) => void;
  onApplied?: (beforePlan: TripPlan) => void;
}) {
  const day = plan.itinerary.days[index];
  const city = cityForDay(day, plan.destination);
  const original = dayStops(day);
  const progress=useTripVisits(plan.trip_id);
  function protectVisited(next:DayStop[]) {
    const recorded=tripStops(day).filter(s=>progress.visits[s.key]);
    original.forEach((stop,i)=>{
      if(recorded.some(item=>item.name===stop.name) && (!next[i]||stopKey(stop)!==stopKey(next[i])))
        throw new Error(stop.name+' has a recorded visit. Keep it in its original position.');
    })
  }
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
  const applying = useRef(false);
  const places = useApiQuery(
    (signal) => getPlaces(query ? { search: query, limit: 12 } : { city, limit: 20 }, signal),
    [city, query],
  );
  const records = new Map(catalog);
  for (const p of picked) records.set(p.id, p);
  const before = schedule(plan, day, records);
  const after = schedule(plan, { ...day, stops: draft, places: [] }, records);
  const changed = routeVersion(original) !== routeVersion(draft);
  function change(next: DayStop[]) {
    try {
      protectVisited(next);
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
    if (applying.current || !changed) return;
    applying.current = true;
    setBusy(true);
    onBusyChange(true);
    try {
      if(!progress.ready)throw new Error('Could not confirm saved visits. Reopen this day before editing.');
      protectVisited(draft);
      const latest = appStore.getState().activePlan;
      const currentDay = latest?.itinerary.days[index];
      if (!latest || latest.trip_id !== plan.trip_id || !currentDay || currentDay.date !== day.date ||
        routeVersion(dayStops(currentDay)) !== routeVersion(original)) {
        setNotice("This day changed. Reopen the editor to review the latest stops.");
        return;
      }
      const days = latest.itinerary.days.slice();
      days[index] = reviseDay(currentDay, draft);
      let next = { ...latest, itinerary: { ...latest.itinerary, days } };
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
      onApplied?.(latest);
      close();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      applying.current = false;
      onBusyChange(false);
      setBusy(false);
    }
  }
  return (
    <PlanningDesk title="Your itinerary" heading={target === null ? "Edit stops" : "Find a stop"}
      onBack={() => {
        if (busy) return;
        if (target === null) close();
        else setTarget(null);
      }}
      footer={target === null ? <View style={styles.row}>
        <View style={{ flexGrow: 1 }}><DeskButton title={busy ? "Applying…" : "Apply changes"}
          disabled={busy || !changed} onPress={() => void apply()} /></View>
        <DeskButton title="Cancel" quiet disabled={busy} onPress={close} />
      </View> : undefined}>
      <Text style={desk.note}>Day {index + 1} · {day.date} · {city}</Text>
      {target === null ? (
        <>
          {after.map(({ stop, start, conflict, duration }, i) => {
            const key = stopKey(stop);
            const open = expanded === key;
            return (
            <View key={key} style={[desk.surface, open && { backgroundColor: G.subtle, borderColor: G.action }]}>
              <Pressable accessibilityLabel={"Options for " + stop.name}
                accessibilityState={{ expanded: open }} aria-expanded={open}
                onPress={() => setExpanded(open ? null : key)}
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={desk.label}>{start === null ? "" : clockTime(start) + " · "}{stop.name}</Text>
                  <Text style={desk.note}>{stop.locked ? "Locked in place" : start === null ? "Unscheduled" : duration + " min visit"}</Text>
                </View>
                {stop.locked ? <Lock size={18} color={G.action} /> : <ChevronDown size={18} color={G.action} />}
              </Pressable>
              {!!conflict && <View style={styles.warning}>
                <TriangleAlert color={G.warning} size={18} />
                <Text style={[desk.note, { color: G.warning, flex: 1 }]}>{conflict}</Text>
              </View>}
              {open && <View style={styles.row}>
                <Action
                  title={stop.locked ? "Unlock stop" : "Lock stop"}
                  disabled={busy}
                  onPress={() => change(draft.map((s, j) => (i === j ? { ...s, locked: !s.locked } : s)))}
                />
                {!stop.locked && (
                  <>
                    {i > 0 && !draft[i - 1].locked && (
                      <Action title="Move earlier" disabled={busy} onPress={() => move(i, -1)} />
                    )}
                    {i < draft.length - 1 && !draft[i + 1].locked && (
                      <Action title="Move later" disabled={busy} onPress={() => move(i, 1)} />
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
            );
          })}
          <View style={styles.row}>
            {draft.length < 8 && (
              <Action title="Add stop" disabled={busy} onPress={() => setTarget(draft.length)} />
            )}
            {draft.length >= 3 && draft.length <= 8 && (
              <Action title="Optimise day" disabled={busy} onPress={optimize} />
            )}
          </View>
          {changed && (
            <RouteEstimates before={before} after={after} />
          )}
        </>
      ) : (
        <>
          <TextInput
            style={desk.input}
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
            <Text style={desk.note}>Finding places…</Text>
          ) : places.error ? (
            <Action title="Retry places" onPress={places.refetch} />
          ) : !places.data?.items.length ? (
            <Text style={desk.note}>Try searching by landmark name.</Text>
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
        <Text accessibilityLiveRegion="polite" style={desk.note}>
          {notice}
        </Text>
      )}
    </PlanningDesk>
  );
}

const styles = {
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const,
  warning: { flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 9, backgroundColor: "#FAEDD5" } as const,
};
