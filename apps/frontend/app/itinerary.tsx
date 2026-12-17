import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Pressable } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MapPin } from "lucide-react-native";

import { checkItinerary } from "../lib/tripReview";
import PressableScale from "../components/common/PressableScale";
import PlaceCarousel from "../components/common/PlaceCarousel";
import { getPlaces } from "../services/endpoints/places";
import type { Place } from "../services/contracts";
import DeckSlideshow from "../components/common/DeckSlideshow";
import PlannerBanner from "../components/home/PlannerBanner";
import { EDITORIAL } from "../constants/colors";
import { AvatarLoadingScreen } from "../components/guide/AvatarLoadingScreen";
import { MascotAvatar } from "../components/guide/MascotAvatar";
import { SpeechBubble } from "../components/guide/SpeechBubble";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import { planTrip, type TripParams } from "../services/endpoints";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAvatar } from "../hooks/useAvatar";
import { useAppStore } from "../stores/appStore";
import { cityForDay, placesForDay } from "../lib/itineraryStops";
import type { ItineraryDay, TripPlan } from "../services/contracts";

import { getTrip, saveTrip } from "../services/endpoints/trips";
import { useAppAuth } from "../providers/authContext";
import { useTripTracking } from "../providers/TripTrackingProvider";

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
    { label: "Stay", pct: pct(budget.lodging), color: "#E8581A" },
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
  | { kind: "critic" };

export default function ItineraryScreen() {
  const { userId } = useAppAuth();
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ItineraryContent key={`${userId ?? 'guest'}:${id ?? 'draft'}`} />;
}
function ItineraryContent() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const auth = useAppAuth();
  const guide = useAppStore((s) => s.guide);
  const destination = useAppStore((s) => s.destinationState) as string | null;
  const prefs = useAppStore((s) => s.tripPrefs);
  const savedPlan = useAppStore((s) => s.savedPlan);
  const activePlan = useAppStore((s) => s.activePlan);
  const setActivePlan = useAppStore((s) => s.setActivePlan);

  const accent = guide?.color ?? "#E8581A";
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
      constraints: prefs?.constraints,
      origin: prefs?.origin ?? "",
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
    prefs?.constraints,
    prefs?.origin,
    prefs?.startDate,
    prefs?.endDate,
    prefs?.budget,
    prefs?.currency,
    prefs?.travelers,
    prefs?.pace,
    prefs?.stayType,
    prefs?.transportMode,
    prefs?.interests,
  ]);

  const { data: fetchedPlan, loading, error, refetch } = useApiQuery(
    (signal) =>
      id ? (auth.isLoaded && auth.isSignedIn ? getTrip(id, signal).then(row => ({ ...row.generatedItinerary, saved_trip_id: row.id } as TripPlan)) : Promise.resolve(null))
        : savedPlan ? Promise.resolve(savedPlan) : prefs ? planTrip(params, signal) : Promise.resolve(null),
    id ? ["private", id, auth.isLoaded, auth.userId] : savedPlan
      ? ["saved", savedPlan.trip_id]
      : [
          params.destination,
          params.origin,
          JSON.stringify(params.constraints),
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
  const { react, setExpression, speak } = avatar;
  const [celebrationStage, setCelebrationStage] = useState<"idle" | "celebrating" | "proud">("idle");
  const prevLoadingRef = useRef(loading);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const basePlan = id ? fetchedPlan : savedPlan ?? fetchedPlan;
  // Chat edits (trip-chat screen) replace the plan on screen without re-planning.
  const plan =
    activePlan && basePlan && activePlan.trip_id === basePlan.trip_id
      ? { ...activePlan, saved_trip_id: basePlan.saved_trip_id ?? activePlan.saved_trip_id }
      : basePlan;
  const loadingPlan = id ? loading || !auth.isLoaded : savedPlan ? false : loading;

  useEffect(() => {
    if (!loadingPlan) return;
    setElapsedSeconds(0);
    const started = Date.now();
    const ticker = setInterval(() => setElapsedSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(ticker);
  }, [loadingPlan]);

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
      react("planStart", { destination: planDestination });
      // If generation takes >10s, switch from thinking.gif to nervous.png
      timeout10s = setTimeout(() => {
        setExpression("nervous");
        speak("Your request is still running.");
      }, 10000);
    } else if (error) {
      react("planError", { rateLimited: error.status === 429 });
    } else if (prevLoadingRef.current && fetchedPlan) {
      // Transition through celebration sequence: celebrating -> proud -> idle
      setCelebrationStage("celebrating");
      react("planSuccess");

      timer1 = setTimeout(() => {
        setCelebrationStage("proud");
        setExpression("proud");
        speak("Crafted with care. Here's your journey!");

        timer2 = setTimeout(() => {
          setCelebrationStage("idle");
          setExpression("idle");
        }, 2000);
      }, 2500);
    }

    prevLoadingRef.current = loadingPlan;

    return () => {
      if (timeout10s) clearTimeout(timeout10s);
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
    };
  }, [loadingPlan, error, fetchedPlan, planDestination, react, setExpression, speak]);

  if ((id && auth.isLoaded && !auth.isSignedIn) || (!id && !prefs && !savedPlan)) {
    return <SafeAreaView style={{ flex: 1, padding: 24, backgroundColor: '#FFFDF8', gap: 20 }}><Text style={{ fontSize: 22 }}>{id ? 'Sign in to load this private trip.' : 'Choose your trip preferences to begin.'}</Text><PressableScale onPress={() => router.replace(id ? { pathname: '/login', params: { next: `/itinerary?id=${encodeURIComponent(id)}` } } : '/trip-preferences')}><Text>{id ? 'Sign in' : 'Choose trip preferences'}</Text></PressableScale><PressableScale onPress={() => router.replace('/trips')}><Text>Back to saved trips</Text></PressableScale></SafeAreaView>;
  }
  if (loadingPlan) {
    return (
      <AvatarLoadingScreen
        destination={planDestination}
        accent={accent}
        expression={avatar.expression === "nervous" ? "nervous" : "thinking"}
        message={avatar.message ?? undefined}
        elapsedSeconds={elapsedSeconds}
        openingSavedTrip={!!id}
        onCancel={id
          ? () => router.replace("/trips")
          : () => router.replace({ pathname: "/trip-preferences", params: { resume: "1" } })}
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
    const needsPreferences = error?.code === "budget_unmet" || error?.code === "transport_unmet";
    const errorMessage = rateLimited
      ? "AI request limit reached. Please try again in a few minutes."
      : error?.message ?? "Couldn't plan your trip right now. Is the backend running?";

    const handleRetry = () => {
      avatar.react("retry");
      refetch();
    };

    return (
      <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>{id ? "Couldn't open this itinerary" : "Couldn't build your itinerary"}</Text>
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
          onPress={needsPreferences
            ? () => router.replace({ pathname: "/trip-preferences", params: { resume: "1" } })
            : handleRetry}
        >
          <Text style={styles.primaryText}>{needsPreferences ? "Edit Trip Preferences" : "Try Again"}</Text>
        </PressableScale>
        <PressableScale
          style={styles.ghostBtn}
          haptic={false}
          onPress={() => id
            ? router.replace("/trips")
            : router.replace({ pathname: "/trip-preferences", params: { resume: "1" } })}
        >
          <Text style={styles.ghostText}>{id ? "Back to My Trips" : "Edit trip details"}</Text>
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
  const days = plan.itinerary.days;
  const [selectedDate, setSelectedDate] = useState(() =>
    days.find((day) => day.date === indiaDate())?.date ?? days[0]?.date,
  );
  const dayIndex = Math.max(0, days.findIndex((day) => day.date === selectedDate));
  const selectedDay = days[dayIndex];
  const tracking = useTripTracking();
  const [showTools, setShowTools] = useState(false);
  const auth = useAppAuth();
  const prefs = useAppStore(s => s.tripPrefs);
  const setSavedPlan = useAppStore(s => s.setSavedPlan);
  const catalogKey = [...new Set(plan.itinerary.days.flatMap((day) => (day.stops ?? [])
    .filter((stop) => stop.from_catalog && stop.place_id)
    .map((stop) => stop.place_id!)))].join(",");
  const catalog = useApiQuery(async (signal) => {
    const ids = catalogKey ? catalogKey.split(",") : [];
    const items: Place[] = [];
    for (let i = 0; i < ids.length; i += 40) {
      const batch = ids.slice(i, i + 40);
      items.push(...(await getPlaces({ ids: batch.join(","), limit: batch.length }, signal)).items);
    }
    return items;
  }, [catalogKey]);
  const catalogById = useMemo(() => new Map(catalog.data?.map((place) => [place.id, place])), [catalog.data]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const save = async () => {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
      const row = await saveTrip({ budget: Math.round(plan.budget.total), duration: plan.itinerary.days.length, preferences: prefs ?? { destination: plan.destination, start_date: plan.start_date, end_date: plan.end_date }, itinerary: plan });
      setSavedPlan({ ...plan, saved_trip_id: row.id });
      router.replace({ pathname: '/itinerary', params: { id: row.id } });
    } catch (err) { setSaveError(err instanceof Error ? err.message : 'Could not save. Try again.'); }
    finally { setSaving(false); }
  };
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
    list.push({ kind: "critic" });
    return list;
  }, [hotel]);

  return (
    <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.page}>
        <PressableScale accessibilityLabel="Back to saved trips" style={styles.ghostBtn} onPress={() => router.canGoBack() ? router.back() : router.replace("/trips")}><Text style={styles.ghostText}>← Back</Text></PressableScale>
        <PlannerBanner compact step="YOUR AI ITINERARY" title={plan.destination}
          detail={`${plan.start_date} to ${plan.end_date} · ${plan.itinerary.days.length} days · Estimated ${money(plan.budget.total, currency)}`} />
        <PressableScale style={styles.companionAction} onPress={() => router.push({
          pathname: "/trip-companion", params: { trip: plan.trip_id, day: selectedDay?.date ?? "" },
        })}>
          <MapPin size={22} color={EDITORIAL.ink} />
          <View style={{ flex: 1 }}>
            <Text style={styles.saveLabel}>{tracking.tripId === plan.trip_id ? "Return to trip map" : "Start trip · Open map"}</Text>
            <Text style={styles.companionCopy}>Directions, nearby services, and memories</Text>
          </View>
        </PressableScale>
        {saveError ? <Text accessibilityRole="alert" style={{ color: '#FCA5A5' }}>{saveError}</Text> : null}
        {!plan.saved_trip_id && <PressableScale disabled={saving} style={styles.saveAction} onPress={() => {
          if (auth.isSignedIn) void save();
          else {
            setSavedPlan(plan);
            router.push({ pathname: '/login', params: { next: '/itinerary' } });
          }
        }}>
          <Text style={styles.saveLabel}>{saving ? 'Saving…' : auth.isSignedIn ? 'Save trip to my account' : 'Sign in to save trip'}</Text>
        </PressableScale>}
        <View style={styles.quickActions}>
          <PressableScale style={styles.editBtn} accessibilityState={{ expanded: showTools }} onPress={() => setShowTools(!showTools)}>
            <Text style={styles.editText}>{showTools ? "Hide trip tools" : "Trip tools"}</Text>
          </PressableScale>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/trip-chat")}>
            <Text style={styles.editText}>Edit this trip with chat</Text>
          </PressableScale>
        </View>
        {showTools && <View style={styles.toolsPanel}>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/weather")}><Text style={styles.editText}>Weather forecast</Text></PressableScale>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/route-order")}><Text style={styles.editText}>Route order</Text></PressableScale>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/budget")}><Text style={styles.editText}>Track actual spending</Text></PressableScale>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/(tabs)/translate")}><Text style={styles.editText}>Translate</Text></PressableScale>
          <PressableScale style={styles.editBtn} onPress={() => router.push("/offline")}><Text style={styles.editText}>Offline downloads</Text></PressableScale>
        </View>}
        {plan.saved_trip_id && <PressableScale style={styles.editBtn} onPress={() => router.push(`/packing-list/${plan.saved_trip_id}`)}><Text style={styles.editText}>Open Potli packing list</Text></PressableScale>}
        <Text accessibilityRole="header" style={styles.title}>Day by day</Text>
        {!!days.length && <ScrollView horizontal showsHorizontalScrollIndicator style={styles.dayScroller} contentContainerStyle={styles.daySelector} accessibilityRole="tablist">
          {days.map((day, idx) => (
            <PressableScale key={`${day.date}-${idx}`} accessibilityRole="tab"
              accessibilityState={{ selected: dayIndex === idx }}
              aria-selected={dayIndex === idx}
              style={[styles.dayTab, dayIndex === idx && styles.dayTabActive]}
              onPress={() => setSelectedDate(day.date)}>
              <Text style={[styles.dayTabText, dayIndex === idx && styles.dayTabTextActive]}>Day {idx + 1}</Text>
              <Text style={[styles.dayTabText, dayIndex === idx && styles.dayTabTextActive]}>{day.date}</Text>
            </PressableScale>
          ))}
        </ScrollView>}
        {catalog.error && <PressableScale onPress={catalog.refetch} style={styles.ghostBtn}>
          <Text style={styles.ghostText}>Retry loading place photos and details</Text>
        </PressableScale>}
        {selectedDay && (
          <DaySlide key={`${selectedDay.date}-${dayIndex}`} day={selectedDay} idx={dayIndex} accent={accent} currency={currency}
            destination={plan.destination} onOpenHub={openHub} catalogById={catalogById} />
        )}
        <Text accessibilityRole="header" style={styles.title}>Trip details</Text>
        <Text style={styles.swipeHint}>Review weather, budget, stays, and availability before traveling.</Text>

        <View style={styles.deckArea}>
          <DeckSlideshow
            data={slides}
            height={deckHeight}
            keyExtractor={(s) => s.kind}
            renderSlide={(s) => {
              if (s.kind === "brief") {
                return (
                  <SlideShell>
                    <Text style={styles.slideKicker}>Overview</Text>
                    <Text style={styles.slideTitle}>{plan.destination}</Text>
                    {!plan.meta.grounding?.meets_target ? <View style={styles.warning}><Text style={styles.warningText}>Catalog grounding is incomplete. Unlinked names and claims are unverified suggestions; confirm entry fees, opening hours and availability before travel.</Text></View> : null}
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
                    <Text style={styles.body}>{plan.weather.source === 'open-meteo' ? 'Open-Meteo forecast with AI interpretation' : 'Live forecast unavailable for these dates'}</Text>
                    {plan.weather.source !== 'open-meteo' ? <Text style={styles.note}>Seasonal / AI background · not a forecast</Text> : null}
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

              return (
                <SlideShell>
                  <Text style={styles.slideKicker}>
                    Critic · {plan.critique.overall_score}/10
                  </Text>
                  <Text style={styles.slideTitle}>Checks and unknowns</Text>
                  {checkItinerary(plan.itinerary.days,plan.budget.total,prefs?.budget).map((check,i) => <Text key={`check-${i}`} style={styles.note}>{check.status === 'conflict' ? 'Conflict' : 'Unknown'}: {check.message}</Text>)}
                  <Text style={styles.note}>Other saved advice below may be AI generated; it is not verified evidence.</Text>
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
          style={[styles.primaryBtn, { backgroundColor: accent }]}
          onPress={() => router.replace("/(tabs)/explore")}
        >
          <Text style={styles.primaryText}>Start Exploring {state} →</Text>
        </PressableScale>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function indiaDate() {
  const date = new Date(Date.now() + 330 * 60 * 1000);
  return date.toISOString().slice(0, 10);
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
  catalogById,
  day,
  idx,
  accent,
  currency,
  destination,
  onOpenHub,
}: {
  catalogById: Map<string, Place>;
  day: ItineraryDay;
  idx: number;
  accent: string;
  currency: string;
  destination: string;
  onOpenHub: (city: string, place?: string, date?: string) => void;
}) {
  const city = cityForDay(day, destination);
  const places = placesForDay(day);
  const catalogIds = new Map(
    (day.stops ?? []).filter((s) => s.from_catalog && s.place_id).map((s) => [s.name, s.place_id])
  );

  return (
    <View style={styles.slide}>
      <LinearGradient
        colors={["rgba(232,88,26,0.18)", "rgba(4,18,42,0.15)"]}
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

        <Text accessibilityRole="header" style={styles.dayTitle}>{day.theme}</Text>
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
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/route-order", params: { city } })}>
          <Text style={styles.dayCityLink}>Compare a route through {city}</Text>
        </Pressable>

        <PlaceCarousel allStops places={places.map((name) => {
          const id = catalogIds.get(name) ?? undefined;
          const record = id ? catalogById.get(id) : undefined;
          return { ...record, id, name, cityName: record?.cityName ?? city,
            onOpen: id
              ? () => router.push({ pathname: "/destination/[id]", params: { id } })
              : () => onOpenHub(city, name, day.date) };
        })} />

        <Text style={styles.slotLabel}>Morning</Text>
        <Text style={styles.activity}>
          {day.morning}
        </Text>
        <Text style={styles.slotLabel}>Afternoon</Text>
        <Text style={styles.activity}>
          {day.afternoon}
        </Text>
        <Text style={styles.slotLabel}>Evening</Text>
        <Text style={styles.activity}>
          {day.evening}
        </Text>
        {!!day.meals?.length && <>
          <Text style={styles.slotLabel}>Meals</Text>
          <Text style={styles.activity}>{day.meals.join(" · ")}</Text>
        </>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  companionAction: { flexDirection: "row", gap: 11, alignItems: "center", padding: 14, borderRadius: 14, backgroundColor: EDITORIAL.marigold },
  companionCopy: { color: EDITORIAL.ink, fontFamily: FONT_FAMILY.sans, fontSize: 13 },
  quickActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toolsPanel: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 12, backgroundColor: EDITORIAL.panel, borderRadius: 14 },
  dayScroller: { flexGrow: 0, flexShrink: 0 },
  daySelector: { gap: 8, paddingBottom: 8, alignItems: "flex-start" },
  dayTab: { paddingHorizontal: 14, paddingVertical: 8, gap: 4, borderRadius: 12, backgroundColor: EDITORIAL.panel, borderColor: EDITORIAL.border, borderWidth: 1 },
  dayTabActive: { backgroundColor: EDITORIAL.marigold, borderColor: EDITORIAL.marigold },
  dayTabText: { color: EDITORIAL.paper, fontFamily: FONT_FAMILY.sansBold, fontSize: 13 },
  dayTabTextActive: { color: EDITORIAL.ink },
  fill: { flex: 1 },
  page: { width: "100%", maxWidth: 980, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  saveAction: { alignSelf: "flex-start", minHeight: 48, paddingHorizontal: 16, justifyContent: "center", borderRadius: 10, backgroundColor: EDITORIAL.marigold },
  saveLabel: { color: EDITORIAL.ink, fontFamily: FONT_FAMILY.sansBold },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 30 },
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
    backgroundColor: EDITORIAL.panel,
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
    alignSelf: "flex-start",
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 10,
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
