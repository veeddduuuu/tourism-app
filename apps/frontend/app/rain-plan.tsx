import { editorialStyles } from "../constants/editorialStyles";
import { EDITORIAL } from "../constants/colors";
import React, { useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import PressableScale from "../components/common/PressableScale";
import { FONT_FAMILY } from "../constants/typography";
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
  const guide = useAppStore((s) => s.guide);
  const accent = guide?.color ?? "#E8581A";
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

  const idx = Math.max(0, Number(params.day ?? 0) || 0);
  const day = plan?.itinerary.days[idx] ?? null;
  const city = day && plan ? cityForDay(day, plan.destination) : "";

  const { data, loading, error, refetch } = useApiQuery(
    (signal) =>
      day && plan
        ? getWeatherAlternatives(
            { day: { ...day, city }, destination: plan.destination, assumeBadWeather: assumeBad },
            signal
          )
        : Promise.reject(new Error("No itinerary day selected")),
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

  return (
    <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back from rain plan" onPress={() => router.canGoBack() ? router.back() : router.replace("/trips" as never)}>
            <Text style={styles.back}>← Back</Text>
          </Pressable>
          <Text style={styles.kicker}>RAIN PLAN · DAY {idx + 1}</Text>
          <Text style={styles.title} numberOfLines={1}>
            {city || "Your trip"}
          </Text>
          {day ? <Text style={styles.sub}>📅 {day.date} · {day.theme}</Text> : null}
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.muted}>Weather swaps require your approval. Locked stops are preserved. Accepted swaps use browser-local storage when available; native persistence is pending.</Text>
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
          {!day ? (
            <Text style={styles.muted}>Open a plan first, then pick a day.</Text>
          ) : loading ? (
            <View style={styles.center}>
              <ActivityIndicator color="white" />
              <Text style={styles.muted}>Checking the forecast and nearby indoor places…</Text>
            </View>
          ) : error || !data ? (
            <View style={styles.center}>
              <Text style={styles.errorText}>
                {error?.status === 429
                  ? "Too many requests — try again in a few minutes."
                  : error?.message ?? "Couldn't load alternatives."}
              </Text>
              <PressableScale style={[styles.btn, { backgroundColor: accent }]} onPress={refetch}>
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
                    <Pressable
                      key={`${alt.rank}-${alt.name}`}
                      style={styles.card}
                      accessibilityRole={alt.kind === 'place' ? 'button' : undefined}
                      accessibilityLabel={`Explore alternative ${alt.name}`}
                      disabled={alt.kind !== 'place'}
                      onPress={() => openPlace(alt)}
                    >
                      <View style={styles.cardTop}>
                        <Text style={styles.rank}>{alt.rank}</Text>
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
                    </Pressable>
                  ))}
                </>
              ) : (
                <>
                  <Text style={styles.muted}>{data.notes[data.notes.length - 1]}</Text>
                  {data.weather.source === "unavailable" && !assumeBad ? (
                    <PressableScale
                      style={[styles.btn, { backgroundColor: accent }]}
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
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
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
  fill: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8, ...editorialStyles.topFrame },
  back: { color: "#9FD3FF", fontWeight: "700", marginBottom: 6 },
  kicker: { color: "#7FB0E8", fontSize: 11, fontFamily: FONT_FAMILY.sansExtraBold, letterSpacing: 2 },
  title: { color: "white", fontSize: 28, marginTop: 2, ...editorialStyles.title },
  sub: { color: "#8FB6E6", marginTop: 4, fontSize: 13 },
  body: { padding: 20, paddingBottom: 40 },
  center: { alignItems: "center", gap: 12, paddingTop: 40 },
  muted: { color: "#C9DCF2", fontSize: 14, lineHeight: 21, marginTop: 8 },
  errorText: { color: "#FCA5A5", fontSize: 14, textAlign: "center" },

  weather: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  weatherBad: { backgroundColor: "rgba(37,99,235,0.18)", borderColor: "rgba(96,165,250,0.5)" },
  weatherTitle: { color: "white", fontSize: 15, marginBottom: 4, ...editorialStyles.title },
  weatherLine: { color: "#DCEEFF", fontSize: 13, lineHeight: 20 },

  section: { color: "#FFD166", fontWeight: "800", letterSpacing: 1.2, fontSize: 11, marginTop: 20, marginBottom: 8, textTransform: "uppercase" },
  card: {
    padding: 14,
    marginBottom: 10,
    ...editorialStyles.travelCard,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  rank: { color: "#FFD166", fontSize: 22, fontFamily: FONT_FAMILY.displayBold, width: 22 },
  cardTitle: { color: "white", fontSize: 16, fontWeight: "800" },
  cardMeta: { color: "#8FB6E6", fontSize: 12, marginTop: 2 },
  badge: { fontSize: 11, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, overflow: "hidden" },
  badgeCatalog: { color: "#86EFAC", backgroundColor: "rgba(34,197,94,0.15)" },
  badgeGeneric: { color: "#FDE68A", backgroundColor: "rgba(234,179,8,0.15)" },
  reason: { color: "#EAF3FF", fontSize: 14, lineHeight: 20 },
  replaces: { color: "#9EC3EC", fontSize: 12, marginTop: 6 },

  btn: { marginTop: 16, paddingVertical: 13, paddingHorizontal: 22, borderRadius: 30, alignItems: "center" },
  btnText: { color: "white", fontWeight: "800" },
  footnote: { color: "#7FB0E8", fontSize: 12, marginTop: 16, textAlign: "center" },
});
