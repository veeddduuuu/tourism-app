import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import PressableScale from "../components/common/PressableScale";
import DeckSlideshow from "../components/common/DeckSlideshow";
import GuideAvatar from "../components/guide/GuideAvatar";
import AvatarLoadingScreen from "../components/guide/AvatarLoadingScreen";
import MascotAvatar from "../components/guide/MascotAvatar";
import SpeechBubble from "../components/guide/SpeechBubble";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import { planTrip, type TripParams } from "../services/endpoints";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAvatar } from "../hooks/useAvatar";
import { useAppStore } from "../stores/appStore";
import { cityForDay, placesForDay } from "../lib/itineraryStops";
import type { ItineraryDay, TripPlan } from "../services/contracts";

function money(amount: number, currency = "INR") {
  if (currency.toUpperCase() === "INR") {
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
  }
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency.toUpperCase(),
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

function budgetBars(budget: {
  travel: number;
  lodging: number;
  food: number;
  activities: number;
  misc: number;
  total: number;
}) {
  const total = budget.total || 1;
  const pct = (n: number) => Math.max(0, Math.min(100, Math.round((n / total) * 100)));
  return [
    { label: "Stay", pct: pct(budget.lodging), color: "#FF6B35" },
    { label: "Transport", pct: pct(budget.travel), color: "#22C55E" },
    { label: "Food", pct: pct(budget.food), color: "#FFB703" },
    { label: "Activities", pct: pct(budget.activities), color: "#2563EB" },
    { label: "Misc", pct: pct(budget.misc), color: "#A78BFA" },
  ];
}

type Slide =
  | { kind: "brief" }
  | { kind: "weather" }
  | { kind: "budget" }
  | { kind: "stay" }
  | { kind: "travel" }
  | { kind: "day"; day: ItineraryDay; idx: number }
  | { kind: "critic" };

export default function ItineraryScreen() {
  const guide = useAppStore((s: any) => s.guide);
  const destination = useAppStore((s: any) => s.destinationState) as string | null;
  const prefs = useAppStore((s: any) => s.tripPrefs);
  const savedPlan = useAppStore((s) => s.savedPlan);
  const activePlan = useAppStore((s) => s.activePlan);
  const setActivePlan = useAppStore((s) => s.setActivePlan);

  const accent = guide?.color ?? "#FF6B35";
  const state = destination ?? "India";
  const planDestination = prefs?.destination ?? state;

  const params: TripParams = useMemo(() => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const iso = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const start = new Date(today);
    start.setDate(start.getDate() + 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 3);

    return {
      destination: planDestination,
      origin: prefs?.origin ?? "Delhi",
      startDate: prefs?.startDate ?? iso(start),
      endDate: prefs?.endDate ?? iso(end),
      budget: prefs?.budget ?? 40000,
      currency: prefs?.currency ?? "INR",
      travelers: prefs?.travelers ?? 2,
      pace: prefs?.pace ?? "moderate",
      interests: prefs?.interests ?? [],
      stayType: prefs?.stayType ?? "budget",
      transportMode: prefs?.transportMode ?? "any",
    };
  }, [
    planDestination,
    prefs?.origin,
    prefs?.startDate,
    prefs?.endDate,
    prefs?.budget,
    prefs?.currency,
    prefs?.travelers,
    prefs?.pace,
    prefs?.stayType,
    prefs?.transportMode,
    (prefs?.interests ?? []).join(","),
  ]);

  const { data: fetchedPlan, loading, error, refetch } = useApiQuery(
    (signal) =>
      savedPlan ? Promise.resolve(savedPlan) : planTrip(params, signal),
    savedPlan
      ? ["saved", savedPlan.trip_id]
      : [
          params.destination,
          params.origin,
          params.startDate,
          params.endDate,
          params.budget,
          params.currency,
          params.travelers,
          params.pace,
          params.stayType,
          params.transportMode,
          params.interests.join(","),
        ]
  );

  const avatar = useAvatar();
  const [celebrationStage, setCelebrationStage] = useState<"idle" | "celebrating" | "proud">("idle");
  const prevLoadingRef = useRef(loading);

  const basePlan = savedPlan ?? fetchedPlan;
  // Chat edits (trip-chat screen) replace the plan on screen without re-planning.
  const plan =
    activePlan && basePlan && activePlan.trip_id === basePlan.trip_id
      ? activePlan
      : basePlan;
  const loadingPlan = savedPlan ? false : loading;

  useEffect(() => {
    if (basePlan && activePlan?.trip_id !== basePlan.trip_id) {
      setActivePlan(basePlan);
    }
  }, [basePlan, activePlan?.trip_id, setActivePlan]);

  useEffect(() => {
    let timer1: ReturnType<typeof setTimeout> | null = null;
    let timer2: ReturnType<typeof setTimeout> | null = null;
    let timeout10s: ReturnType<typeof setTimeout> | null = null;

    if (loadingPlan) {
      avatar.react("planStart", { destination: planDestination });
      // If generation takes >10s, switch from thinking.gif to nervous.png
      timeout10s = setTimeout(() => {
        avatar.setExpression("nervous");
        avatar.speak("Taking a little longer than usual — finalizing all the details!");
      }, 10000);
    } else if (error) {
      avatar.react("planError", { rateLimited: error.status === 429 });
    } else if (prevLoadingRef.current && fetchedPlan) {
      // Transition through celebration sequence: celebrating -> proud -> idle
      setCelebrationStage("celebrating");
      avatar.react("planSuccess");

      timer1 = setTimeout(() => {
        setCelebrationStage("proud");
        avatar.setExpression("proud");
        avatar.speak("Crafted with care. Here's your journey!");

        timer2 = setTimeout(() => {
          setCelebrationStage("idle");
          avatar.setExpression("idle");
        }, 2000);
      }, 2500);
    }

    prevLoadingRef.current = loadingPlan;

    return () => {
      if (timeout10s) clearTimeout(timeout10s);
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
    };
  }, [loadingPlan, error, fetchedPlan, planDestination]);

  if (loadingPlan) {
    return (
      <AvatarLoadingScreen
        destination={planDestination}
        accent={accent}
        expression={avatar.expression === "nervous" ? "nervous" : "thinking"}
        message={avatar.message ?? undefined}
      />
    );
  }

  if (celebrationStage === "celebrating" || celebrationStage === "proud") {
    return (
      <AvatarLoadingScreen
        destination={planDestination}
        accent={accent}
        expression={celebrationStage}
        message={
          celebrationStage === "celebrating"
            ? "Your itinerary is ready! Let's explore."
            : "Crafted with care. Here's your journey!"
        }
      />
    );
  }

  if (error || !plan) {
    const rateLimited = error?.status === 429;
    const errorMessage = rateLimited
      ? "AI request limit reached. Please try again in a few minutes."
      : error?.message ?? "Couldn't plan your trip right now. Is the backend running?";

    const handleRetry = () => {
      avatar.react("retry");
      refetch();
    };

    return (
      <LinearGradient colors={["#04122A", "#0A2E5C", "#123E78"]} style={styles.center}>
        <MascotAvatar
          expression={rateLimited ? "sad" : "confused"}
          size={96}
          showRing={true}
          ringColor={accent}
        />
        <View style={styles.errorBubbleContainer}>
          <SpeechBubble
            title="Aarohi · Travel Guide"
            message={errorMessage}
            color={accent}
            position="center"
            style={styles.errorBubble}
          />
        </View>
        <PressableScale
          style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 24 }]}
          onPress={handleRetry}
        >
          <Text style={styles.primaryText}>Try Again</Text>
        </PressableScale>
        <PressableScale
          style={styles.ghostBtn}
          haptic={false}
          onPress={() => router.replace("/(tabs)")}
        >
          <Text style={styles.ghostText}>Skip to app →</Text>
        </PressableScale>
      </LinearGradient>
    );
  }

  return <ItineraryDeck plan={plan} accent={accent} state={state} />;
}

function ItineraryDeck({
  plan,
  accent,
  state,
}: {
  plan: TripPlan;
  accent: string;
  state: string;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const deckHeight = Math.min(520, Math.max(360, windowHeight - 230));
  const bars = budgetBars(plan.budget);
  const currency = plan.budget.currency || "INR";
  const hotel = plan.hotels.recommendations[0];
  const weatherWarn =
    plan.weather.alerts?.[0] ??
    (plan.critique.issues.find((i) => i.area.toLowerCase().includes("weather"))?.message ||
      null);

  const openHub = (city: string, place?: string, date?: string) => {
    router.push({
      pathname: "/place-hub",
      params: {
        city,
        place: place ?? "",
        destination: plan.destination,
        date: date ?? "",
      },
    });
  };

  const slides = useMemo<Slide[]>(() => {
    const list: Slide[] = [{ kind: "brief" }, { kind: "weather" }, { kind: "budget" }];
    if (hotel) list.push({ kind: "stay" });
    list.push({ kind: "travel" });
    plan.itinerary.days.forEach((day, idx) => list.push({ kind: "day", day, idx }));
    list.push({ kind: "critic" });
    return list;
  }, [hotel, plan.itinerary.days]);

  return (
    <LinearGradient colors={["#04122A", "#0A2E5C", "#123E78"]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.header}>
          <Text style={styles.kicker}>YOUR AI ITINERARY</Text>
          <Text style={styles.title} numberOfLines={1}>
            {plan.destination}
          </Text>
          <Text style={styles.swipeHint}>Swipe the deck · {slides.length} cards</Text>
        </View>

        <View style={styles.deckArea}>
          <DeckSlideshow
            data={slides}
            height={deckHeight}
            keyExtractor={(s, i) =>
              s.kind === "day" ? `day-${s.idx}` : `${s.kind}-${i}`
            }
            renderSlide={(s) => {
              if (s.kind === "brief") {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Overview</Text>
                    <Text style={styles.slideTitle}>{plan.destination}</Text>
                    <Text style={styles.summary} numberOfLines={6}>
                      {plan.summary}
                    </Text>
                    <View style={styles.metaRow}>
                      <Pressable
                        style={[styles.chip, { backgroundColor: accent }]}
                        onPress={() => openHub(plan.destination)}
                      >
                        <Text style={styles.chipText}>📍 {plan.destination}</Text>
                      </Pressable>
                      <View style={styles.chip}>
                        <Text style={styles.chipText}>
                          💰 {money(plan.budget.total, currency)}
                        </Text>
                      </View>
                      <View style={styles.chip}>
                        <Text style={styles.chipText}>
                          🗓️ {plan.itinerary.days.length} days
                        </Text>
                      </View>
                      <View style={styles.chip}>
                        <Text style={styles.chipText}>
                          ⭐ {plan.critique.overall_score}/10
                        </Text>
                      </View>
                      {(plan.meta.grounding?.catalog_places ?? 0) > 0 &&
                      (plan.meta.grounding?.named_stops ?? 0) > 0 ? (
                        <View style={styles.chip}>
                          <Text style={styles.chipText}>
                            📚 {plan.meta.grounding?.catalog_stops}/
                            {plan.meta.grounding?.named_stops} stops from Aaroh
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {weatherWarn ? (
                      <View style={styles.warning}>
                        <Text style={styles.warningText}>⚠️ {weatherWarn}</Text>
                      </View>
                    ) : null}
                  </SlideShell>
                );
              }

              if (s.kind === "weather") {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Weather</Text>
                    <Text style={styles.slideTitle}>Pack for the sky</Text>
                    <Text style={styles.body}>{plan.weather.summary}</Text>
                    {plan.weather.packing_tips?.slice(0, 4).map((t, i) => (
                      <Text key={i} style={styles.activity}>
                        •  {t}
                      </Text>
                    ))}
                  </SlideShell>
                );
              }

              if (s.kind === "budget") {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Budget</Text>
                    <Text style={styles.slideTitle}>{money(plan.budget.total, currency)}</Text>
                    {!plan.budget.within_budget ? (
                      <Text style={styles.overBudget}>
                        Over budget by {money(Math.abs(plan.budget.variance), currency)}
                      </Text>
                    ) : (
                      <Text style={styles.underBudget}>Within budget ✓</Text>
                    )}
                    {bars.map((b) => (
                      <View key={b.label} style={styles.barRow}>
                        <Text style={styles.barLabel}>{b.label}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${b.pct}%`, backgroundColor: b.color },
                            ]}
                          />
                        </View>
                        <Text style={styles.barPct}>{b.pct}%</Text>
                      </View>
                    ))}
                  </SlideShell>
                );
              }

              if (s.kind === "stay" && hotel) {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Stay</Text>
                    <Text style={styles.slideTitle}>{hotel.name}</Text>
                    <Text style={styles.dayCity}>
                      📍 {hotel.area} · {hotel.type}
                    </Text>
                    <Text style={styles.body}>{hotel.why}</Text>
                    <Text style={styles.detail}>
                      {money(hotel.price_per_night, currency)}/night · {hotel.nights} nights
                    </Text>
                    <Text style={styles.detailSub}>{money(hotel.total_estimate, currency)}</Text>
                  </SlideShell>
                );
              }

              if (s.kind === "travel") {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Getting there</Text>
                    <Text style={styles.slideTitle}>On the move</Text>
                    <Text style={styles.body}>{plan.travel.summary}</Text>
                    {plan.travel.to_destination?.slice(0, 3).map((leg, i) => {
                      const from = leg.from ?? leg.from_place ?? "?";
                      const to = leg.to ?? leg.to_place ?? "?";
                      return (
                        <View key={i} style={styles.detailRow}>
                          <Text style={styles.detail}>
                            {from} → {to} ({leg.mode})
                          </Text>
                          <Text style={styles.detailSub}>
                            {money(leg.estimated_cost, currency)}
                          </Text>
                        </View>
                      );
                    })}
                  </SlideShell>
                );
              }

              if (s.kind === "day") {
                return (
                  <DaySlide
                    day={s.day}
                    idx={s.idx}
                    accent={accent}
                    currency={currency}
                    destination={plan.destination}
                    onOpenHub={openHub}
                  />
                );
              }

              return (
                <SlideShell>
                  <Text style={styles.slideKicker}>
                    Critic · {plan.critique.overall_score}/10
                  </Text>
                  <Text style={styles.slideTitle}>Notes</Text>
                  {plan.critique.strengths?.slice(0, 3).map((item, i) => (
                    <Text key={`s${i}`} style={styles.note}>
                      ✓  {item}
                    </Text>
                  ))}
                  {plan.critique.issues?.slice(0, 4).map((issue, i) => (
                    <Text key={`i${i}`} style={styles.note}>
                      •  [{issue.severity}] {issue.message}
                    </Text>
                  ))}
                </SlideShell>
              );
            }}
          />
        </View>

        <PressableScale
          style={styles.editBtn}
          haptic={false}
          onPress={() => router.push("/trip-chat" as any)}
        >
          <Text style={styles.editText}>✏️ Edit this trip with chat</Text>
        </PressableScale>
        <PressableScale
          style={[styles.primaryBtn, { backgroundColor: accent }]}
          onPress={() => router.replace("/(tabs)")}
        >
          <Text style={styles.primaryText}>Start Exploring {state} →</Text>
        </PressableScale>
      </SafeAreaView>
    </LinearGradient>
  );
}

function SlideShell({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.slide}>
      <LinearGradient
        colors={["rgba(255,255,255,0.10)", "rgba(255,255,255,0.03)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.slideInner}>{children}</View>
    </View>
  );
}

function DaySlide({
  day,
  idx,
  accent,
  currency,
  destination,
  onOpenHub,
}: {
  day: ItineraryDay;
  idx: number;
  accent: string;
  currency: string;
  destination: string;
  onOpenHub: (city: string, place?: string, date?: string) => void;
}) {
  const city = cityForDay(day, destination);
  const places = placesForDay(day);
  const fromCatalog = new Set(
    (day.stops ?? []).filter((s) => s.from_catalog).map((s) => s.name)
  );

  return (
    <View style={styles.slide}>
      <LinearGradient
        colors={["rgba(255,107,53,0.18)", "rgba(4,18,42,0.15)"]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.watermark}>{String(idx + 1).padStart(2, "0")}</Text>
      <View style={styles.slideInner}>
        <View style={styles.dayHeader}>
          <View style={[styles.dayBadge, { backgroundColor: accent }]}>
            <Text style={styles.dayBadgeText}>Day {idx + 1}</Text>
          </View>
          <Text style={styles.dayCost}>{money(day.estimated_cost, currency)}</Text>
        </View>

        <Text style={styles.dayTitle}>{day.theme}</Text>
        <Pressable onPress={() => onOpenHub(city, undefined, day.date)}>
          <Text style={styles.dayCityLink}>
            📍 {city} · 📅 {day.date}
          </Text>
        </Pressable>
        {day.weather_note ? (
          <Text style={styles.weatherNote}>🌤 {day.weather_note}</Text>
        ) : null}
        <Pressable
          onPress={() =>
            router.push({ pathname: "/rain-plan" as any, params: { day: String(idx) } })
          }
        >
          <Text style={styles.rainLink}>🌧 Rain plan for this day</Text>
        </Pressable>

        {places.length ? (
          <View style={styles.placeRow}>
            {places.map((p) => (
              <Pressable
                key={p}
                style={styles.placeChip}
                onPress={() => onOpenHub(city, p, day.date)}
              >
                <Text style={styles.placeChipText}>
                  {fromCatalog.has(p) ? "✓ " : ""}
                  {p}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        <Text style={styles.slotLabel}>Morning</Text>
        <Text style={styles.activity} numberOfLines={2}>
          {day.morning}
        </Text>
        <Text style={styles.slotLabel}>Afternoon</Text>
        <Text style={styles.activity} numberOfLines={2}>
          {day.afternoon}
        </Text>
        <Text style={styles.slotLabel}>Evening</Text>
        <Text style={styles.activity} numberOfLines={2}>
          {day.evening}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 30 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },
  deckArea: { flex: 1, justifyContent: "center" },

  errorBubbleContainer: {
    marginTop: 18,
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
  },
  errorBubble: {
    width: "100%",
    maxWidth: 300,
  },
  ghostBtn: { marginTop: 14, padding: 10 },
  ghostText: { color: "#DCEEFF", fontWeight: "600" },

  kicker: {
    color: "#7FB0E8",
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansExtraBold,
    letterSpacing: 2,
  },
  title: {
    color: "white",
    fontSize: FONT_SIZE.hero,
    fontFamily: FONT_FAMILY.displayBold,
    marginTop: 2,
  },
  swipeHint: { color: "#8FB6E6", marginTop: 4, fontSize: 13 },

  slide: {
    flex: 1,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "rgba(8,24,48,0.88)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  slideInner: { flex: 1, padding: 20, justifyContent: "flex-start" },
  slideKicker: {
    color: "#FFD166",
    fontWeight: "800",
    letterSpacing: 1.2,
    fontSize: 11,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  slideTitle: {
    color: "white",
    fontSize: 26,
    fontFamily: FONT_FAMILY.displayBold,
    lineHeight: 32,
    marginBottom: 10,
  },
  summary: { color: "#C9DCF2", fontSize: 14, lineHeight: 21 },
  watermark: {
    position: "absolute",
    right: 8,
    top: -6,
    fontSize: 96,
    fontFamily: FONT_FAMILY.displayBold,
    color: "rgba(255,255,255,0.06)",
  },

  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  chip: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  chipText: { color: "white", fontWeight: "700", fontSize: 12 },

  warning: {
    marginTop: 14,
    backgroundColor: "rgba(234,179,8,0.15)",
    borderColor: "rgba(234,179,8,0.5)",
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  warningText: { color: "#FDE68A", fontSize: 13 },

  body: { color: "#EAF3FF", fontSize: 14, lineHeight: 21, marginBottom: 8 },
  overBudget: { color: "#FCA5A5", fontSize: 13, fontWeight: "700", marginBottom: 10 },
  underBudget: { color: "#86EFAC", fontSize: 13, fontWeight: "700", marginBottom: 10 },

  barRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  barLabel: { color: "#C9DCF2", width: 78, fontSize: 13 },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.1)",
    overflow: "hidden",
  },
  barFill: { height: 8, borderRadius: 4 },
  barPct: { color: "#9EC3EC", width: 40, textAlign: "right", fontSize: 12 },

  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dayBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  dayBadgeText: { color: "white", fontWeight: "800", fontSize: 13 },
  dayCost: { color: "#9EC3EC", fontWeight: "700" },
  dayTitle: {
    color: "white",
    fontSize: 22,
    fontFamily: FONT_FAMILY.displayBold,
    marginTop: 12,
  },
  dayCity: { color: "#8FB6E6", marginTop: 4, marginBottom: 10 },
  dayCityLink: {
    color: "#9FD3FF",
    marginTop: 4,
    marginBottom: 8,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  placeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  placeChip: {
    backgroundColor: "rgba(159,211,255,0.14)",
    borderColor: "rgba(159,211,255,0.35)",
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  placeChipText: { color: "#DCEEFF", fontWeight: "700", fontSize: 12 },
  weatherNote: { color: "#FDE68A", fontSize: 13, marginBottom: 8 },
  rainLink: {
    color: "#9FD3FF",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
    textDecorationLine: "underline",
  },
  slotLabel: { color: "#7FB0E8", fontSize: 12, fontWeight: "800", marginTop: 8, letterSpacing: 0.5 },
  activity: { color: "#EAF3FF", fontSize: 15, lineHeight: 22 },

  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 },
  detail: { color: "#C9DCF2", fontSize: 13, flex: 1, paddingRight: 8 },
  detailSub: { color: "#9EC3EC", fontSize: 12, fontWeight: "600" },

  note: { color: "#EAF3FF", fontSize: 14, lineHeight: 23 },

  packingBtn: {
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.30)",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  packingText: { color: "#DCEEFF", fontWeight: "700", fontSize: 15 },

  editBtn: {
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 30,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.30)",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  editText: { color: "#DCEEFF", fontWeight: "700", fontSize: 14 },

  primaryBtn: {
    marginHorizontal: 20,
    marginBottom: 16,
    marginTop: 8,
    paddingVertical: 15,
    borderRadius: 30,
    alignItems: "center",
  },
  primaryText: { color: "white", fontWeight: "800", fontSize: 16 },
});
