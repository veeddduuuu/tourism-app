import { GUIDE as G } from "../constants/colors";
import React, { useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { Pressable } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from "expo-router";

import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { PlanningDesk, desk } from "../components/trip/PlanningDesk";
import TripEmpty from "../components/trip/TripEmpty";
import { userMessage } from "../services/userMessage";
import { proposeWeatherSwap, readReview, writeReview, type LocalRevision } from "../lib/tripReview";
import { getWeatherAlternatives } from "../services/endpoints";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAppStore } from "../stores/appStore";
import { cityForDay } from "../lib/itineraryStops";
import type { WeatherAlternative, WeatherSignal } from "../services/contracts";

/** Weather reroute (Spec 03): indoor/covered catalog swaps for one itinerary day. */
export default function RainPlanScreen() {
  const params = useLocalSearchParams<{ day?: string }>();
  const plan = useAppStore((s) => s.activePlan);

  const [assumeBad, setAssumeBad] = useState(false);
  const [proposal, setProposal] = useState<LocalRevision | null>(null);
  const [notice, setNotice] = useState('');
  const setActivePlan = useAppStore(s => s.setActivePlan);
  const propose = (alt: WeatherAlternative) => {
    try { if (plan) { setProposal(proposeWeatherSwap(plan, idx, alt)); setNotice('Review before accepting. No changes applied.'); } }
    catch (err) { setNotice((err as Error).message); }
  };
  const accept = () => {
    if (!plan || !proposal) return;
    if (JSON.stringify(plan) !== JSON.stringify(proposal.before)) { setNotice('Plan changed. Request a fresh proposal.'); setProposal(null); return; }
    try { writeReview(plan.trip_id, null, plan); setActivePlan(proposal.after); setProposal(null);
      let saved = false;
      try { saved = Platform.OS === 'web' && typeof localStorage !== 'undefined' && localStorage.getItem('aaroh.active-trip.v1') === JSON.stringify(proposal.after); } catch { /* Session state remains usable if storage is blocked. */ }
      setNotice(saved ? 'Weather change accepted and saved in this browser.' : 'Weather change applied for this session. Persistent storage is unavailable; the saved itinerary was not updated.');
    }
    catch (err) { setNotice((err as Error).message); }
  };

  const undoWeather = () => {
    if (!plan) return;
    try {
      const undo = readReview(plan.trip_id).undo;
      if (!undo) { setNotice('No saved weather change is available to undo.'); return; }
      writeReview(plan.trip_id, null, null); setActivePlan(undo);
      let saved = false;
      try { saved = Platform.OS === 'web' && typeof localStorage !== 'undefined' && localStorage.getItem('aaroh.active-trip.v1') === JSON.stringify(undo); } catch { /* Session state remains usable. */ }
      setNotice(saved ? 'Weather change undone and saved in this browser.' : 'Weather change undone for this session; persistent storage is unavailable.');
    } catch (err) { setNotice(`Could not undo: ${(err as Error).message}`); }
  };

  const idx = Number(params.day ?? 0);
  const day = plan?.itinerary.days[idx] ?? null;
  const city = day && plan ? cityForDay(day, plan.destination) : "";

  const { data, loading, error, refetch } = useApiQuery(
    (signal) =>
      day && plan
        ? getWeatherAlternatives(
            { day: { ...day, city }, destination: plan.destination, assumeBadWeather: assumeBad },
            signal
          )
        : Promise.resolve(null),
    [plan?.trip_id, plan?.destination, idx, assumeBad, day]
  );

  const openPlace = (alt: WeatherAlternative) => {
    if (alt.kind !== "place") return;
    if (alt.from_catalog && alt.place_id) {
      router.push({ pathname: "/destination/[id]", params: { id: alt.place_id } });
      return;
    }
    router.push({
      pathname: "/place-hub",
      params: { city, place: alt.name, destination: plan?.destination ?? "", date: day?.date ?? "" },
    });
  };

  if (!day) return <TripEmpty title="Rain plan" message="Open an itinerary and choose a day to see weather alternatives." />;

  return (
    <PlanningDesk title="Your itinerary" heading="Rain plan"
      onBack={() => router.canGoBack() ? router.back() : router.replace("/itinerary")}>
      <Text style={desk.note}>Day {idx + 1} · {city} · {day.date}</Text>
      <Text style={desk.text}>Review an alternative before changing the itinerary. Locked stops stay in place.</Text>
      {notice ? <Text style={styles.muted}>{notice}</Text> : null}
      {proposal ? <View style={styles.card}>
        <Text style={styles.cardTitle}>Proposed weather change</Text>
        <Text style={styles.reason}>Before: {(proposal.before.itinerary.days[idx].places ?? []).join(', ')} · {proposal.before.itinerary.days[idx].estimated_cost} {plan?.budget.currency}</Text>
        <Text style={styles.reason}>After: {(proposal.after.itinerary.days[idx].places ?? []).join(', ')} · {proposal.after.itinerary.days[idx].estimated_cost} {plan?.budget.currency}</Text>
        <Text style={styles.reason}>{proposal.reply}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Accept weather change" onPress={accept}><Text style={styles.back}>Accept weather change</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Reject weather change" onPress={() => {setProposal(null);setNotice('Rejected. Itinerary unchanged.');}}><Text style={styles.back}>Reject weather change</Text></Pressable>
      </View> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Undo last applied weather change" onPress={undoWeather}><Text style={styles.back}>Undo last applied change</Text></Pressable>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={G.action} />
          <Text style={styles.muted}>Checking the forecast and nearby indoor places…</Text>
        </View>
      ) : error || !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {error?.status === 429
              ? "Too many requests — try again in a few minutes."
              : userMessage(error).text}
          </Text>
          <PressableScale style={styles.btn} onPress={refetch}>
            <Text style={styles.btnText}>Try again</Text>
          </PressableScale>
        </View>
      ) : (
        <>
          <WeatherCard signal={data.weather} />

          {data.alternatives.length ? (
            <>
              <Text style={styles.section}>Swap in instead</Text>
              {data.alternatives.map((alt) => (
                <View key={alt.rank + "-" + alt.name} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{alt.name}</Text>
                      <Text style={styles.cardMeta}>
                        {[
                          alt.category
                            ? alt.category[0].toUpperCase() + alt.category.slice(1)
                            : null,
                          alt.distance_km != null ? `${alt.distance_km} km` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.badge,
                        alt.kind === "fallback" ? styles.badgeGeneric : styles.badgeCatalog,
                      ]}
                    >
                      {alt.kind === "place"
                        ? "Aaroh place"
                        : alt.kind === "food"
                          ? "Food idea"
                          : "Generic idea"}
                    </Text>
                  </View>
                  <Text style={styles.reason}>{alt.reason}</Text>
                  {alt.kind === 'place' && alt.from_catalog && alt.category === 'museum' ? <Pressable accessibilityRole="button" accessibilityLabel={`Review swap to ${alt.name}`} onPress={(event) => {event.stopPropagation();propose(alt);}}><Text style={styles.back}>Review this swap</Text></Pressable> : null}
                  {alt.replaces ? (
                    <Text style={styles.replaces}>Replaces → {alt.replaces}</Text>
                  ) : null}
                  {alt.kind === "place" && <Pressable accessibilityLabel={"Explore alternative " + alt.name}
                    onPress={() => openPlace(alt)}><Text style={styles.back}>Open place</Text></Pressable>}
                </View>
              ))}
            </>
          ) : (
            <>
              <Text style={styles.muted}>{data.notes[data.notes.length - 1]}</Text>
              {data.weather.source === "unavailable" && !assumeBad ? (
                <PressableScale
                  style={styles.btn}
                  onPress={() => setAssumeBad(true)}
                >
                  <Text style={styles.btnText}>Show rainy-day options anyway</Text>
                </PressableScale>
              ) : null}
            </>
          )}

          <Text style={styles.footnote}>
            Search radius {data.radius_km} km ·{" "}
            {data.ranking === "llm" ? "ranked by Aarohi" : "ranked by catalog score"}
          </Text>
        </>
      )}
    </PlanningDesk>
  );
}

function WeatherCard({ signal }: { signal: WeatherSignal }) {
  const label =
    signal.source === "assumed"
      ? "Assumed bad weather (not a live forecast)"
      : signal.source === "unavailable"
        ? "No live forecast yet"
        : `Live forecast · ${signal.condition}`;
  return (
    <View style={[styles.weather, signal.stressed ? styles.weatherBad : null]}>
      <Text style={styles.weatherTitle}>
        {signal.stressed ? "🌧 " : "🌤 "}
        {label}
      </Text>
      {signal.precipitation_chance != null || signal.high_c != null ? (
        <Text style={styles.weatherLine}>
          {[
            signal.precipitation_chance != null
              ? `Rain chance ${Math.round(signal.precipitation_chance)}%`
              : null,
            signal.high_c != null ? `High ${Math.round(signal.high_c)}°C` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      ) : null}
      <Text style={styles.weatherLine}>{signal.provider ?? 'Provider unavailable'} · Checked {signal.fetched_at ?? 'timestamp unavailable'}</Text>
      {signal.reasons.map((r) => (
        <Text key={r} style={styles.weatherLine}>
          • {r}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { ...desk.label, color: G.action, paddingVertical: 8 },
  center: { alignItems: "center", gap: 10 },
  muted: desk.note,
  errorText: { ...desk.note, color: G.danger },
  weather: desk.surface,
  weatherBad: { backgroundColor: "#FAEDD5" },
  weatherTitle: desk.label,
  weatherLine: desk.note,
  section: desk.label,
  card: desk.surface,
  cardTop: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  cardTitle: desk.label,
  cardMeta: desk.note,
  badge: { ...desk.note, borderRadius: 8, paddingHorizontal: 6 },
  badgeCatalog: { color: G.action, backgroundColor: G.subtle },
  badgeGeneric: { color: G.warning, backgroundColor: "#FAEDD5" },
  reason: desk.text,
  replaces: desk.note,
  btn: desk.button,
  btnText: { ...desk.label, color: G.inverse },
  footnote: desk.note,
});
