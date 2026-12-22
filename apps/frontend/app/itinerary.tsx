import LocalizedTravelText from "../components/language/LocalizedTravelText";
import { useAppLanguage } from "../providers/AppLanguageProvider";
import Text from "@/components/common/ReadableText";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Pressable } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from "expo-router";
import { Bookmark, SlidersHorizontal, ChevronRight } from "lucide-react-native";
import { Image } from "expo-image";
import { dayStops, routeVersion, stopKey } from "@aaroh/shared";
import { checkItinerary } from "../lib/tripReview";
import BeforeYouGoBriefing from "../components/trip/BeforeYouGoBriefing";
import DayRouteEditor from "../components/trip/DayRouteEditor";
import DayTimeline from "../components/trip/DayTimeline";
import FestivalProposalCard from "../components/trip/FestivalProposalCard";
import GuideCompanion from "../components/guide/GuideCompanion";
import { PlanningDesk, DeskButton, desk } from "../components/trip/PlanningDesk";
import TripEmpty from "../components/trip/TripEmpty";
import { QueryFeedback } from "../components/common/JourneyScreen";
import { CURATED_BY_ID } from "../constants/curatedMedia";
import { GUIDE as G } from "../constants/colors";
import { getPlaces } from "../services/endpoints/places";
import { getTrip, saveTrip } from "../services/endpoints/trips";
import { apiPost } from "../services/http";
import { userMessage } from "../services/userMessage";
import type { Place, TripPlan } from "../services/contracts";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAppStore } from "../stores/appStore";
import { useAppAuth } from "../providers/authContext";
import { useTripTracking } from "../providers/TripTrackingProvider";
import { cityForDay } from "../lib/itineraryStops";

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
    { label: "Stay", amount: budget.lodging, color: G.action },
    { label: "Transport", amount: budget.travel, color: G.emphasis },
    { label: "Food & activities", amount: budget.food + budget.activities, color: G.warning },
    { label: "Other", amount: budget.misc, color: G.edge },
  ].filter(item => item.amount > 0).map(item => ({ ...item, pct: pct(item.amount) }));
}

type Slide =
  | { kind: "brief" }
  | { kind: "briefing" }
  | { kind: "festivals" }
  | { kind: "weather" }
  | { kind: "budget" }
  | { kind: "stay" }
  | { kind: "travel" }
  | { kind: "critic" };

export default function ItineraryScreen() {
  const auth = useAppAuth();
  const { id, day, slide } = useLocalSearchParams<{ id?: string; day?: string; slide?: string }>();
  return <ItineraryContent key={JSON.stringify([auth.userId, id])} id={id} day={day} slide={slide} />;
}

function ItineraryContent({ id, day, slide }: { id?: string; day?: string; slide?: string }) {
  const { t } = useAppLanguage();
  const auth = useAppAuth();
  const savedPlan = useAppStore(state => state.savedPlan);
  const activePlan = useAppStore(state => state.activePlan);
  const setActivePlan = useAppStore(state => state.setActivePlan);
  const saved = useApiQuery(async signal => {
    if (!id || !auth.isLoaded || !auth.isSignedIn) return null;
    const row = await getTrip(id, signal);
    return row.generatedItinerary ? { ...row.generatedItinerary, saved_trip_id: row.id } as TripPlan : null;
  }, [id, auth.isLoaded, auth.userId, auth.isSignedIn]);
  const base = id ? saved.data : savedPlan ?? activePlan;
  const plan = base && activePlan?.trip_id === base.trip_id ? activePlan : base;
  useEffect(() => {
    if (base) setActivePlan(base);
  }, [base, setActivePlan]);

  if (id && auth.isLoaded && !auth.isSignedIn) {
    return <PlanningDesk title={t("screenYourItinerary")} heading={t("screenPrivateTrip")} onBack={backToTrips}>
      <Text style={desk.text}>{auth.enabled ? t("screenSignInWithTheAccountThatSaved") : t("screenSignInIsUnavailableRightNow")}</Text>
      {auth.enabled && <DeskButton title={t("signIn")} onPress={() =>
        router.replace({ pathname: "/login", params: { next: `/itinerary?id=${encodeURIComponent(id)}` } })} />}
      <DeskButton title={t("screenSavedTrips")} quiet onPress={() => router.replace("/trips")} />
    </PlanningDesk>;
  }
  if (id && (saved.loading || !auth.isLoaded || saved.error)) {
    return <PlanningDesk title={t("screenYourItinerary")} heading={saved.error ? t("screenCannotOpenTrip") : t("screenOpeningItinerary")}
      onBack={backToTrips}>
      <QueryFeedback loading={saved.loading || !auth.isLoaded} error={saved.error} retry={saved.refetch} />
      <DeskButton title={t("screenSavedTrips")} quiet onPress={() => router.replace("/trips")} />
    </PlanningDesk>;
  }
  if (!plan?.itinerary.days.length) {
    return <TripEmpty title={t("screenYourItinerary")} message={t("screenOpenASavedTripOrPlanA")} />;
  }
  return <ItineraryDeck key={plan.trip_id} plan={plan} initialDay={day} initialSlide={slide} />;
}

function backToTrips() {
  if (router.canGoBack()) router.back();
  else router.replace("/trips");
}

function dateLabel(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
}

function ItineraryDeck({ plan, initialDay, initialSlide }: { plan: TripPlan; initialDay?: string; initialSlide?: string }) {
  const { t } = useAppLanguage();
  const [detail, setDetail] = useState<Slide["kind"]>(() =>
    initialSlide === "festivals" || initialSlide === "briefing" || initialSlide === "weather" || initialSlide === "budget"
      ? initialSlide
      : "brief");
  useEffect(() => {
    if (initialSlide === "festivals" || initialSlide === "briefing" || initialSlide === "weather" || initialSlide === "budget") {
      setDetail(initialSlide);
    }
  }, [initialSlide]);
  const days = plan.itinerary.days;
  const stripWidth = Math.min(useWindowDimensions().width - 32, 432);
  const [selectedDate, setSelectedDate] = useState(() =>
    days.find(day => day.date === initialDay)?.date ??
    days.find(day => day.date === new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10))?.date ?? days[0].date);
  const dayIndex = Math.max(0, days.findIndex(day => day.date === selectedDate));
  const selectedDay = days[dayIndex];
  const city = cityForDay(selectedDay, plan.destination);
  const [panel, setPanel] = useState<"tools" | "days" | "budget" | "editor" | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [routeUndo, setRouteUndo] = useState<{ index: number; before: TripPlan } | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const tracking = useTripTracking();
  const auth = useAppAuth();
  const setSavedPlan = useAppStore(state => state.setSavedPlan);
  const setActivePlan = useAppStore(state => state.setActivePlan);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");
  const catalogKey = [...new Set(days.flatMap(day => (day.stops ?? [])
    .filter(stop => stop.from_catalog && stop.place_id).map(stop => stop.place_id!)))].join(",");
  const catalog = useApiQuery(async signal => {
    const ids = catalogKey ? catalogKey.split(",") : [];
    const items: Place[] = [];
    for (let i = 0; i < ids.length; i += 40) {
      const batch = ids.slice(i, i + 40);
      items.push(...(await getPlaces({ ids: batch.join(","), limit: batch.length }, signal)).items);
    }
    return items;
  }, [catalogKey]);
  const catalogById = useMemo(() => new Map(catalog.data?.map(place => [place.id, place])), [catalog.data]);

  async function save() {
    if (savingRef.current || plan.saved_trip_id) return;
    if (!auth.isSignedIn) {
      if (!auth.enabled) {
        setSaveError("Sign-in is unavailable right now.");
        return;
      }
      setSavedPlan(plan);
      router.push({ pathname: "/login", params: { next: `/itinerary?day=${selectedDay.date}` } });
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const row = await saveTrip({
        budget: Math.round(cap ?? plan.budget.total),
        duration: days.length,
        preferences: plan.request ?? {
          destination: plan.destination, start_date: plan.start_date, end_date: plan.end_date,
          budget: { amount: cap ?? plan.budget.total, currency },
        },
        itinerary: plan,
      });
      const updated = { ...plan, saved_trip_id: row.id };
      setSavedPlan(updated);
      setActivePlan(updated);
    } catch (error) {
      setSaveError(t(`error_${userMessage(error).kind}`));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const currency = plan.budget.currency || "INR";
  const previousCap = plan.budget.total - plan.budget.variance;
  const cap = plan.request ? (plan.request.budget.currency === currency ? plan.request.budget.amount : undefined) :
    (Number.isFinite(previousCap) && previousCap > 0 ? previousCap : undefined);
  const variance = cap === undefined ? undefined : plan.budget.total - cap;
  const travelers = plan.request?.travelers;
  const bars = budgetBars(plan.budget);
  const dateRange = [plan.start_date, plan.end_date].filter((date, i, values) => values.indexOf(date) === i)
    .map(date => dateLabel(date, { day: "numeric", month: "short", year: "numeric" })).join(" – ");
  const photo = days.flatMap(day => day.stops ?? []).map(stop => CURATED_BY_ID.get(stop.place_id ?? "")).find(Boolean);
  const hotel = plan.hotels.recommendations.find(stay =>
    Math.abs(stay.total_estimate - plan.budget.lodging) < 0.01) ?? plan.hotels.recommendations[0];
  const weatherWarn = plan.weather.alerts?.[0] ??
    plan.critique.issues.find(issue => issue.area.toLowerCase().includes("weather"))?.message;
  const slides: Slide[] = [
    { kind: "brief" },
    { kind: "briefing" },
    { kind: "festivals" },
    { kind: "weather" },
    ...(hotel ? [{ kind: "stay" } as const] : []),
    { kind: "travel" },
    { kind: "critic" },
  ];

  async function undoRouteEdit() {
    if (!routeUndo || undoBusy) return;
    setUndoBusy(true);
    setSaveError("");
    try {
      const targetIndex = routeUndo.index;
      const currentDay = plan.itinerary.days[targetIndex];
      const priorDay = routeUndo.before.itinerary.days[targetIndex];
      let restored = routeUndo.before;
      if (plan.saved_trip_id && currentDay && priorDay) {
        const response = await apiPost<{ plan: TripPlan }>("/ai/trip/" + plan.saved_trip_id + "/day-route", {
          index: targetIndex,
          date: currentDay.date,
          expected: routeVersion(dayStops(currentDay)),
          stops: dayStops(priorDay).map((s) => ({ key: stopKey(s), locked: !!s.locked })),
        });
        restored = { ...response.plan, saved_trip_id: plan.saved_trip_id };
      }
      setSavedPlan(restored);
      setActivePlan(restored);
      setRouteUndo(null);
    } catch (err) {
      setSaveError(t(`error_${userMessage(err).kind}`));
    } finally {
      setUndoBusy(false);
    }
  }
  const varianceText = variance === undefined ? "Group cap unavailable" : variance === 0 ? "At your budget cap" :
    variance > 0 ? "Over budget by " + money(variance, currency) : money(-variance, currency) + " remaining";
  const openHub = (hubCity: string, place?: string, date?: string) => router.push({
    pathname: "/place-hub", params: { city: hubCity, place: place ?? "", destination: plan.destination, date: date ?? "" },
  });
  const close = () => setPanel(null);
  const saveLabel = plan.saved_trip_id ? "Saved" : saving ? "Saving…" : auth.isSignedIn ? "Save" : "Sign in to save";

  return <>
    <PlanningDesk title={t("screenYourItinerary")} onBack={backToTrips} obscured={panel !== null}
      toolbarAction={<Pressable accessibilityLabel={saveLabel} accessibilityState={{ busy: saving }}
        onPress={() => void save()} disabled={saving || !!plan.saved_trip_id || !auth.isLoaded} style={styles.inline}>
        <Bookmark size={18} color={G.action} /><Text style={styles.link}>{saveLabel}</Text>
      </Pressable>}
      footer={<View style={styles.footer}>
        <View style={{ flexGrow: 1 }}>
          <DeskButton title={tracking.journey?.id === plan.trip_id && !tracking.journey.ended ? t("screenReturnToCompanion") : t("screenStartTrip")} onPress={() =>
            router.push({ pathname: "/trip-companion", params: { trip: plan.trip_id, day: selectedDay.date, resume: "1" } })} />
        </View>
        <Pressable style={[styles.selector, styles.inline]} accessibilityLabel={t("screenTripTools")}
          accessibilityState={{ expanded: panel === "tools" }} aria-expanded={panel === "tools"} onPress={() => setPanel("tools")}>
          <SlidersHorizontal size={18} color={G.action} /><Text style={styles.link}>{t("screenTripTools")}</Text>
        </Pressable>
      </View>}>
      {!!saveError && <Text accessibilityRole="alert" style={styles.warningText}>{saveError}</Text>}
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.link}>{dateRange}</Text>
          <Text accessibilityRole="header" style={desk.title}>{plan.destination}</Text>
          <Text style={desk.note}>{days.length} {days.length === 1 ? t("screenDay") : t("screenDays")}
            {travelers ? ` · ${travelers} ${travelers === 1 ? "traveller" : "travellers"}` : ""}</Text>
        </View>
        {photo && <View style={{ width: 94, gap: 3 }}>
          <Image source={photo.image} style={{ width: 94, height: 70, borderRadius: 12 }} contentFit="cover"
            accessibilityLabel={photo.place} />
          <Text style={styles.credit}>{photo.author} · {photo.license}</Text>
        </View>}
      </View>
      <View style={[styles.footer, styles.estimate]}>
        <View style={styles.figure}><Text style={desk.label}>{money(plan.budget.total, currency)}</Text><Text style={desk.note}>{t("screenEstimatedTotal")}</Text></View>
        <View style={styles.figure}><Text style={[desk.label, variance !== undefined && variance > 0 && { color: G.danger }]}>
          {varianceText}</Text></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={days.length > 3}
        style={days.length > 3 && { width: stripWidth }}
        contentContainerStyle={styles.days} accessibilityRole="tablist">
        {days.map((day, index) => (
          <Pressable key={day.date} accessibilityRole="tab" accessibilityState={{ selected: dayIndex === index }}
            aria-selected={dayIndex === index} style={[styles.selector, days.length > 3 ? { width: (stripWidth - 16) / 3 } :
              { minWidth: 82, flexGrow: 1, maxWidth: 140 }, dayIndex === index && styles.selected]}
            onPress={() => setSelectedDate(day.date)}>
            <Text style={desk.label}>Day {index + 1}</Text>
            <Text style={desk.note}>{dateLabel(day.date, { weekday: "short", day: "numeric", month: "short" })}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {days.length > 3 && <DeskButton title={`Choose a day · Day ${dayIndex + 1}`} quiet onPress={() => setPanel("days")} />}
      <DayTimeline key={selectedDay.date} plan={plan} index={dayIndex} catalog={catalogById} onOpenHub={openHub} onEdit={() => setPanel("editor")} />
      {routeUndo && (
        <DeskButton
          quiet
          title={undoBusy ? t("screenUndoingRouteEdit") : t("screenUndoLastRouteEdit")}
          disabled={undoBusy}
          onPress={() => void undoRouteEdit()}
        />
      )}
      {catalog.error && catalogKey && <DeskButton title={t("screenRetryPlaceDetails")} quiet onPress={catalog.refetch} />}
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.slideTitle}>{t("screenTripDetails")}</Text>
        <Pressable accessibilityLabel={t("screenViewBudget")} style={styles.inline} onPress={() => setPanel("budget")}>
          <Text style={styles.link}>{t("screenViewBudget")}</Text><ChevronRight size={18} color={G.action} />
        </Pressable>
      </View>
      <View style={styles.footer}>
        {slides.map(({ kind }) => <Pressable key={kind} aria-pressed={kind === detail}
          accessibilityState={{ selected: kind === detail }} style={[styles.selector, kind === detail && styles.selected]}
          onPress={() => setDetail(kind)}>
          <Text style={desk.label}>{{ brief: "Overview", briefing: "Before you go", festivals: "Festivals", weather: "Weather", budget: "Budget", stay: "Stay", travel: "Travel", critic: "Checks" }[kind]}</Text>
        </Pressable>)}
      </View>
      {slides.filter(item => item.kind===detail).map((s) => {
            if (s.kind === "brief") {
              return (
                <SlideShell key={s.kind}>
                  <Text style={styles.slideKicker}>{t("screenOverview")}</Text>
                  <Text style={styles.slideTitle}>{plan.destination}</Text>
                  {!plan.meta.grounding?.meets_target ? <View style={styles.warning}><Text style={styles.warningText}>{t("screenCheckDirectionsEntryFeesAndHoursFor")}</Text></View> : null}
                  <LocalizedTravelText text={plan.itinerary.summary} style={styles.summary} actionLabel={t("screenTranslatedItinerary")} />
                  <View style={styles.metaRow}>
                    <Pressable
                      style={[styles.chip, { backgroundColor: G.subtle }]}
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
                  </View>
                  {weatherWarn ? (
                    <View style={styles.warning}>
                      <Text style={styles.warningText}>⚠️ {weatherWarn}</Text>
                    </View>
                  ) : null}
                </SlideShell>
              );
            }

            if (s.kind === "briefing") {
              return <BeforeYouGoBriefing key={s.kind} plan={plan} dayIndex={dayIndex} catalog={catalogById} />;
            }

            if (s.kind === "festivals") {
              return <FestivalProposalCard key={s.kind} plan={plan} />;
            }

            if (s.kind === "weather") {
              return (
                <SlideShell key={s.kind}>
                  <Text style={styles.slideKicker}>{t("weather")}</Text>
                  <Text style={styles.slideTitle}>{t("screenPackForTheSky")}</Text>
                  <Text style={styles.body}>{plan.weather.source === 'open-meteo' ? t("screenForecastFromOpenMeteo") : t("screenLiveForecastUnavailableForTheseDates")}</Text>
                  {plan.weather.source !== 'open-meteo' ? <Text style={styles.note}>{t("screenTypicalSeasonalConditions")}</Text> : null}
                  <LocalizedTravelText text={plan.weather.summary} style={styles.body} />
                  {plan.weather.packing_tips?.slice(0, 4).map((t, i) => (
                    <Text key={i} style={styles.activity}>
                      •  {t}
                    </Text>
                  ))}
                </SlideShell>
              );
            }

            if (s.kind === "stay" && hotel) {
              return (
                <SlideShell key={s.kind}>
                  <Text style={styles.slideKicker}>{t("screenStay")}</Text>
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
                <SlideShell key={s.kind}>
                  <Text style={styles.slideKicker}>{t("screenGettingThere")}</Text>
                  <Text style={styles.slideTitle}>{t("screenOnTheMove")}</Text>
                  <LocalizedTravelText text={plan.travel.summary} style={styles.body} />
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
              <SlideShell key={s.kind}>
                <Text style={styles.slideKicker}>
                  Review · {plan.critique.overall_score}/10
                </Text>
                <Text style={styles.slideTitle}>{t("screenChecksAndUnknowns")}</Text>
                {checkItinerary(plan.itinerary.days,plan.budget.total,cap).map((check,i) => <Text key={`check-${i}`} style={styles.note}>{check.status === 'conflict' ? t("screenConflict") : t("screenUnknown")}: {check.message}</Text>)}
                <Text style={styles.note}>{t("screenConfirmLocalConditionsBeforeDeparture")}</Text>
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
      })}

    </PlanningDesk>
    <Modal visible={panel !== null} animationType="none" onRequestClose={() => { if (!savingEdit) close(); }}>
      {panel === "editor"
        ? <DayRouteEditor plan={plan} index={dayIndex} catalog={catalogById} close={close} onBusyChange={setSavingEdit}
            onApplied={(before) => setRouteUndo({ index: dayIndex, before })} />
        :
      <PlanningDesk title={t("screenYourItinerary")} heading={panel === "tools" ? "Trip tools" : panel === "days" ? "Choose a day" : "Trip budget"}
        onBack={close} footer={panel === "budget" ?
          <DeskButton title={t("screenTrackSpending")} quiet onPress={() => {
            close();
            router.push({ pathname: "/budget", params: { destination: plan.destination } });
          }} /> : undefined}>
        {panel === "days" && days.map((day, index) =>
          <DeskButton key={day.date} title={`Day ${index + 1} · ${dateLabel(day.date, { day: "numeric", month: "short" })}`}
            quiet={index !== dayIndex} onPress={() => { setSelectedDate(day.date); close(); }} />)}
        {panel === "tools" && <>
          <Text style={desk.note}>{city} · Day {dayIndex + 1}</Text>
          <DeskButton title={t("screenBeforeYouGoBriefing")} quiet onPress={() => { close(); setDetail("briefing"); }} />
          <DeskButton title={t("screenFestivalsTravelImpact")} quiet onPress={() => { close(); setDetail("festivals"); }} />
          <DeskButton title={t("screenEditThisTripWithChat")} quiet onPress={() => { close(); router.push("/trip-chat"); }} />
          <DeskButton title={t("screenNearbyStays")} quiet onPress={() => { close(); router.push({ pathname: "/listings", params: { city, kind: "hotels" } }); }} />
          <DeskButton title={t("screenNearbyFood")} quiet onPress={() => { close(); router.push({ pathname: "/listings", params: { city, kind: "restaurants" } }); }} />
          <DeskButton title={t("screenWeatherForecast")} quiet onPress={() => { close(); router.push("/weather"); }} />
          <DeskButton title={t("rainAlternatives")} quiet onPress={() => {
            close();
            router.push({ pathname: "/rain-plan", params: { day: String(dayIndex) } });
          }} />
          <DeskButton title={t("screenRouteOrder")} quiet onPress={() => { close(); router.push({ pathname: "/route-order", params: { city } }); }} />
          <DeskButton title={t("screenTrackActualSpending")} quiet onPress={() => {
            close();
            router.push({ pathname: "/budget", params: { destination: plan.destination } });
          }} />
          <DeskButton title={t("screenAskBharat")} quiet onPress={() => { close(); router.push({ pathname: "/ask-bharat", params: { city } } as never); }} />
          <DeskButton title={t("screenAarohTrails")} quiet onPress={() => { close(); router.push({ pathname: "/trails", params: { city } }); }} />
          <DeskButton title={t("screenShortOutings")} quiet onPress={() => { close(); router.push({ pathname: "/outings", params: { city } }); }} />
          <DeskButton title={t("translate")} quiet onPress={() => { close(); router.push("/(tabs)/translate"); }} />
          <DeskButton title={t("screenOfflineDownloads")} quiet onPress={() => { close(); router.push("/offline"); }} />
          <DeskButton title={t("screenGuideTipPreferences")} quiet onPress={() => { close(); router.push("/guide-selector"); }} />
          {plan.saved_trip_id ? (
            <DeskButton title={t("screenOpenPotliPackingList")} quiet onPress={() => {
              close();
              router.push(`/packing-list/${plan.saved_trip_id}`);
            }} />
          ) : (
            <Text style={desk.note}>{t("screenSaveThisTripToUnlockYourPotli")}</Text>
          )}
        </>}
        {panel === "budget" && <>
          <Text style={desk.note}>{plan.destination} · {days.length} days</Text>
          <View style={[desk.surface, { backgroundColor: G.subtle }]}>
            <Text style={desk.label}>{t("screenEstimatedTotal")}</Text>
            <Text style={desk.title}>{money(plan.budget.total, currency)}</Text>
            {cap !== undefined && <Text style={desk.note}>Group cap {money(cap, currency)}</Text>}
            <Text style={[desk.label, { color: variance !== undefined && variance > 0 ? G.danger : G.action }]}>{varianceText}</Text>
          </View>
          <View style={[styles.footer, styles.estimate]}>
            {!!travelers && <View style={styles.figure}><Text style={desk.label}>{money(plan.budget.total / travelers, currency)}</Text>
              <Text style={desk.note}>{t("screenPerPerson")}</Text></View>}
            <View style={styles.figure}><Text style={desk.label}>{money(plan.budget.total / days.length, currency)}</Text>
              <Text style={desk.note}>{t("screenGroupPerDay")}</Text></View>
          </View>
          <View style={desk.surface}>
            <Text style={styles.slideTitle}>{t("screenEstimatedCosts")}</Text>
            {!!bars.length && <View style={styles.bar}>{bars.map(bar =>
              <View key={bar.label} style={{ flex: bar.amount, backgroundColor: bar.color }} />)}</View>}
            {bars.map(bar => <View key={bar.label} style={styles.costLine}>
              <View style={[styles.dot, { backgroundColor: bar.color }]} />
              <Text style={[desk.label, { flex: 1 }]}>{bar.label}</Text>
              <Text style={desk.note}>{money(bar.amount, currency)} · {bar.pct}%</Text>
            </View>)}
          </View>
          <Text style={styles.warningText}>{t("screenRecordWhatYouActuallySpendInTrack")}</Text>
        </>}
      </PlanningDesk>}
    </Modal>
    <GuideCompanion
      suppressed={panel !== null}
      tripStage="upcoming"
      destination={plan.destination}
      savedTripId={plan.saved_trip_id}
    />
  </>;
}

function SlideShell({ children }: { children: React.ReactNode }) {
  return <View style={desk.surface}>{children}</View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  footer: { flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap: 8 },
  inline: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  link: { ...desk.label, color: G.action, flexShrink: 1 },
  credit: { ...desk.note, fontSize: 10, lineHeight: 14 },
  estimate: { padding: 12, backgroundColor: G.subtle, borderRadius: 12 },
  figure: { flex: 1, minWidth: 110, justifyContent: "center" },
  days: { gap: 8, flexGrow: 1, alignItems: "stretch" },
  selector: { backgroundColor: G.surface, borderWidth: 1, borderColor: G.edge, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 5, justifyContent: "center", alignItems: "center" },
  selected: { backgroundColor: G.subtle, borderColor: G.action },
  slideTitle: { ...desk.label, fontSize: 20, lineHeight: 26, flexShrink: 1 },
  slideKicker: { ...desk.note, color: G.action },
  summary: desk.text,
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { backgroundColor: G.subtle, borderRadius: 10, padding: 8, justifyContent: "center" },
  chipText: desk.note,
  warning: { padding: 10, backgroundColor: "#FAEDD5", borderRadius: 10 },
  warningText: { ...desk.note, color: G.warning },
  body: desk.text,
  note: desk.note,
  costLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, paddingVertical: 6 },
  bar: { flexDirection: "row", borderRadius: 6, height: 8, overflow: "hidden" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  activity: desk.note,
  detail: { ...desk.text, flex: 1 },
  detailSub: desk.note,
  detailRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  dayCity: desk.note,
});
