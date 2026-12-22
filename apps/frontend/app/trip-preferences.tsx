import { useAppLanguage } from "../providers/AppLanguageProvider";
import { Image } from "expo-image";
import Text from "@/components/common/ReadableText";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, useWindowDimensions, ScrollView, StyleSheet, View, type TextInput as NativeInput, type LayoutChangeEvent } from "react-native";
import { TextInput, Pressable } from "../components/common/EditorialControls";
import { PlanningDesk, DeskButton, desk } from "../components/trip/PlanningDesk";
import { GUIDE as G } from "../constants/colors";
import { FONT_FAMILY, typeStyles } from "../constants/typography";
import { userMessage } from "../services/userMessage";
import { matchesRegion } from "../lib/regions";
import { PLANNER_STATUS_LINES } from "../constants/avatarExpressions";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { randomUUID } from "expo-crypto";
import * as Haptics from "expo-haptics";

import {
  Check,
  Minus,
  Plus,
  Search,
  Clock3,
  Circle,
  Compass,
  TriangleAlert,
  Route,
  Wallet,
  ChevronDown,
  CalendarDays,
} from "lucide-react-native";
import BudgetSplit from "../components/trip/BudgetSplit";
import TripCalendar, { pretty } from "../components/trip/TripCalendar";
import { citiesForState, ORIGIN_CITIES } from "../constants/tripCities";
import { useApiQuery } from "../hooks/useApiQuery";
import { getCities, planTrip, ApiError } from "../services/endpoints";
import { useAppStore } from "../stores/appStore";
import { useSuvidha } from "../stores/suvidhaStore";
import type { TripPrefs } from "../stores/appStore";
import { useAvatar } from "../hooks/useAvatar";

const PACE_OPTIONS: { key: TripPrefs["pace"]; label: string }[] = [
  { key: "relaxed", label: "Relaxed" },
  { key: "moderate", label: "Moderate" },
  { key: "packed", label: "Packed" },
];

const STAY_OPTIONS: { key: NonNullable<TripPrefs["stayType"]>; label: string }[] = [
  { key: "hostel", label: "Hostel" },
  { key: "budget", label: "Budget" },
  { key: "boutique", label: "Boutique" },
  { key: "luxury", label: "Luxury" },
  { key: "apartment", label: "Apartment" },
];

const TRANSPORT_OPTIONS: { key: TripPrefs["transportMode"]; label: string }[] = [
  { key: "any", label: "Any" },
  { key: "flight", label: "Flight" },
  { key: "train", label: "Train" },
  { key: "car", label: "Car" },
  { key: "mixed", label: "Mixed" },
];

const INTEREST_SUGGESTIONS = [
  "monuments",
  "nature",
  "food",
  "festivals",
  "shopping",
  "temples",
  "beaches",
  "museums",
  "nightlife",
  "adventure",
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(d: Date, days: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Default trip window for a target month (e.g. from a festival): a week out if
 * that month is under way with time left, otherwise the 1st of its next
 * occurrence. Without a month: a week from today.
 */
function defaultTripStart(today: Date, month: number | null): Date {
  const soon = addDays(today, 7);
  if (!month) return soon;
  if (soon.getMonth() + 1 === month) return soon;
  const year = month > today.getMonth() + 1 ? today.getFullYear() : today.getFullYear() + 1;
  return new Date(year, month - 1, 1);
}

function isValidISODate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00");
  return !Number.isNaN(d.getTime()) && toISODate(d) === value;
}

function plannerError(error: unknown, t: ReturnType<typeof useAppLanguage>["t"]) {
  if (error instanceof ApiError && (error.code === "budget_unmet" || error.code === "transport_unmet")) {
    return "The plan couldn’t fit your budget or transport choices. Try different dates, transport or a larger budget.";
  }
  return t(`error_${userMessage(error).kind}`);
}

const { text: ink, action: green, inverse: ivory } = G;
const bold = typeStyles.action.fontFamily;
function Choice({ text, selected, onPress }: { text: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityState={{ selected }} aria-pressed={selected} onPress={onPress} style={[s.choice, selected && s.active]}>
      {selected && <Check size={15} color={ivory} />}
      <Text style={[s.choiceText, selected && { color: ivory }]}>{text}</Text>
    </Pressable>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.group}>
      <Text style={s.label}>{label}</Text>
      <View style={s.wrap}>
        {options.map((option) => (
          <Choice
            key={option.key}
            text={option.label}
            selected={value === option.key}
            onPress={() => onChange(option.key)}
          />
        ))}
      </View>
    </View>
  );
}

function TripField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  identifier,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  placeholder: string;
  maxLength?: number;
  identifier?: string;
}) {
  return (
    <View style={s.group}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={identifier ?? label}
        value={value ?? ""}
        style={s.input}
        maxLength={maxLength}
        placeholder={placeholder}
        onChangeText={onChange}
      />
    </View>
  );
}

export default function TripPreferences() {
  const { t } = useAppLanguage();
  const suvidha = useSuvidha();
  // Optional target month (1–12), e.g. from "Plan a trip for this festival".
  const params = useLocalSearchParams<{
    month?: string;
    pace?: string;
    resume?: string;
    draft?: string;
    city?: string;
    review?: string;
    festivalId?: string;
    festivalName?: string;
    festivalChoice?: string;
    festivalStart?: string;
    festivalEnd?: string;
    festivalLocality?: string;
    festivalAccess?: string;
    festivalVerified?: string;
  }>();
  const monthParam = Number(params.month);
  const targetMonth = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12 ? monthParam : null;
  const destinationState = useAppStore((s) => s.destinationState);
  const tripPrefs = useAppStore((s) => s.tripPrefs);
  const navigation = useNavigation();
  const draft = useAppStore(state => state.plannerDraft);
  const setPlannerDraft = useAppStore(state => state.setPlannerDraft);
  const previous = params.resume === "1" ? (params.draft === "1" ? draft ?? tripPrefs : tripPrefs) : null;
  const setTripPrefs = useAppStore((s) => s.setTripPrefs);
  const setSavedPlan = useAppStore((s) => s.setSavedPlan);

  const { width } = useWindowDimensions();
  const stacked = width < 350 || suvidha.largeText;
  const scroll = useRef<ScrollView>(null);
  const originInput = useRef<NativeInput>(null);
  const [cityField, setCityField] = useState<"origin" | "destination" | null>(null);
  const [focusTarget, setFocusTarget] = useState<"route" | "dates" | null>(null);
  const datesY = useRef(0);
  const splitY = useRef(0);
  const [styleInterests, setStyleInterests] = useState<string[]>([]);
  const [customize, setCustomize] = useState(false);
  const [details, setDetails] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const place = destinationState ?? "India";
  // Catalog cities first (busiest first) so the planner can ground the plan in
  // Aaroh's places; the static list is only an offline fallback.
  const { data: catalogCities, error: citiesError } = useApiQuery(
    (signal) => (destinationState ? getCities(destinationState, signal) : Promise.resolve([])),
    [destinationState],
  );
  const focusCities = useMemo(() => {
    const fromCatalog = (catalogCities ?? []).filter((c) => c.placeCount > 0).map((c) => c.name);
    if (fromCatalog.length) return fromCatalog;
    return citiesError || catalogCities ? citiesForState(destinationState) : [];
  }, [catalogCities, citiesError, destinationState]);

  const today = useMemo(() => new Date(), []);
  const defaultStart = useMemo(() => defaultTripStart(today, targetMonth), [today, targetMonth]);
  const [destination, setDestination] = useState(
    previous?.destination ??
      (params.city && destinationState ? `${params.city}, ${destinationState}` : place),
  );
  const [origin, setOrigin] = useState(previous?.origin ?? "");
  const [startDate, setStartDate] = useState((previous?.startDate || undefined) ?? toISODate(defaultStart));
  const [endDate, setEndDate] = useState((previous?.endDate || undefined) ?? toISODate(addDays(defaultStart, 3)));
  const [budget, setBudget] = useState(String(previous?.budget ?? 40000));
  const [travelers, updateTravelers] = useState(String(previous?.travelers ?? 2));
  const [pace, setPace] = useState<TripPrefs["pace"]>(
    previous?.pace ?? (params.pace === "relaxed" || suvidha.relaxedPace ? "relaxed" : "moderate"),
  );
  const [stayType, setStayType] = useState<NonNullable<TripPrefs["stayType"]>>(
    previous?.stayType ?? "budget",
  );
  const [transportMode, setTransportMode] = useState<TripPrefs["transportMode"]>(
    previous?.transportMode ?? "any",
  );
  const [interests, setInterests] = useState<string[]>(previous?.interests ?? []);
  const [interestDraft, setInterestDraft] = useState("");

  const requestedReview = previous && params.review === "1" && previous.origin.trim() && previous.destination.trim() &&
    isValidISODate(previous.startDate) && isValidISODate(previous.endDate) && previous.endDate >= previous.startDate;
  const [step, setStep] = useState(requestedReview ? 3 : 0);
  const [generation, setGeneration] = useState({ busy: false, error: "", elapsed: 0 });
  const request = useRef<AbortController | null>(null);
  const previousAttempt = useAppStore(state => state.plannerAttempt);
  const setPlannerAttempt = useAppStore(state => state.setPlannerAttempt);
  const attempt = useRef(params.resume === "1" && params.draft === "1" ? previousAttempt : null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!generation.busy) return;
    const start = Date.now();
    const timer = setInterval(() => setGeneration(value => ({
      ...value, elapsed: Math.floor((Date.now() - start) / 1000),
    })), 1000);
    return () => clearInterval(timer);
  }, [generation.busy]);
  const [unit, setUnit] = useState("group");
  const [enteredUnit, setEnteredUnit] = useState("group");
  const [needs, setNeeds] = useState<NonNullable<TripPrefs["constraints"]>>(() => {
    const base = previous?.constraints ?? {};
    const validChoice =
      params.festivalChoice === "include_celebration" ||
      params.festivalChoice === "avoid_affected_areas" ||
      params.festivalChoice === "keep_current_plan"
        ? params.festivalChoice
        : null;
    if (
      params.festivalId &&
      params.festivalName &&
      validChoice &&
      params.festivalStart &&
      params.festivalEnd &&
      isValidISODate(params.festivalStart) &&
      isValidISODate(params.festivalEnd) &&
      params.festivalEnd >= params.festivalStart
    ) {
      const existing = base.festivals ?? [];
      if (!existing.some((item) => item.eventId === params.festivalId)) {
        return {
          ...base,
          festivals: [
            ...existing,
            {
              eventId: params.festivalId,
              eventName: params.festivalName,
              locality: params.festivalLocality || undefined,
              start: params.festivalStart,
              end: params.festivalEnd,
              choice: validChoice,
              accessSummary: params.festivalAccess || undefined,
              verifiedOccurrence: params.festivalVerified === "1",
            },
          ],
        };
      }
    }
    return base;
  });
  const [needsPilgrimage, setNeedsPilgrimage] = useState(previous?.pilgrimage);
  const [overnightStay, setOvernightStay] = useState(previous?.constraints?.allocation?.stay || 35);
  const pilgrimageSupported = /^amritsar(?:,\s*punjab)?$/i.test(destination.trim());
  const steps = ["Route", "Budget", "Style", "Review"];
  const days = 1 + (Date.parse(endDate) - Date.parse(startDate)) / 86400000;
  const travel = Math.min(needs.allocation?.travel ?? 25, days === 1 ? 95 : 90);
  const stay = days === 1 ? 0 : Math.min(overnightStay, 95 - travel);
  const allocation = useMemo(() => ({ stay, travel }), [stay, travel]);
  const timeOk = (time?: string) => !time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const timesOk =
    timeOk(needs.arrival) &&
    timeOk(needs.departure) &&
    (days !== 1 || !needs.arrival || !needs.departure || needs.departure > needs.arrival);
  const amount = Number(budget.replace(/,/g, ""));
  const travelersNum = Number(travelers);
  const budgetNum = amount * (enteredUnit === "group" ? 1 : travelersNum);
  // Switching display units must never round the actual group limit.
  const displayedAmount = unit === "group" ? budgetNum : budgetNum / travelersNum;
  const displayedBudget =
    unit === enteredUnit || !budget || !Number.isFinite(displayedAmount)
      ? budget
      : String(Math.round(displayedAmount * 100) / 100);
  function setTravelers(count: string) {
    if (unit !== enteredUnit && Number.isFinite(displayedAmount)) {
      setBudget(String(displayedAmount));
      setEnteredUnit(unit);
    }
    updateTravelers(count);
  }
  const datesOk = isValidISODate(startDate) && isValidISODate(endDate) && endDate >= startDate;

  const routeOk = destination.trim().length > 0 && origin.trim().length > 0 && datesOk && timesOk;
  const validBudget =
    Number.isFinite(budgetNum) &&
    budgetNum >= 5000 &&
    Number.isSafeInteger(travelersNum) &&
    travelersNum >= 1;

  const canSubmit = routeOk && validBudget;
  const addInterest = (raw: string) => {
    const value = raw.trim().toLowerCase();
    if (!value) return;
    setInterests((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setInterestDraft("");
  };

  const toggleSuggestion = (key: string) => {
    Haptics.selectionAsync().catch(() => {});
    setInterests((prev) => (prev.includes(key) ? prev.filter((i) => i !== key) : [...prev, key]));
  };

  const avatar = useAvatar();
  const { react } = avatar;

  useEffect(() => {
    react("onboardingPrefs");
  }, [react]);

  const formValues = useMemo<TripPrefs>(() => ({
      destination: destination.trim(),
      origin: origin.trim(),
      startDate,
      endDate,
      budget: budgetNum,
      currency: "INR",
      travelers: travelersNum,
      pace,
      constraints: { ...needs, allocation },
      pilgrimage: pilgrimageSupported ? needsPilgrimage : undefined,
      interests: interestDraft.trim() ? [...new Set([...interests, interestDraft.trim()])] : interests,
      stayType,
      transportMode,
  }), [destination, origin, startDate, endDate, budgetNum, travelersNum, pace, needs,
    allocation, pilgrimageSupported, needsPilgrimage, interests, interestDraft, stayType, transportMode]);

  // An unfinished form must never become the input for /itinerary.
  const submitted = useRef(false);
  const initialValues = useRef(JSON.stringify(formValues));
  useEffect(() => navigation.addListener("beforeRemove", () => {
    if (!submitted.current && JSON.stringify(formValues) !== initialValues.current) {
      setPlannerDraft(formValues);
    }
  }), [navigation, formValues, setPlannerDraft]);

  function stopWaiting() {
    request.current?.abort();
    request.current = null;
    setGeneration({ busy: false, error: "", elapsed: 0 });
  }

  async function submit() {
    if (!canSubmit || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPlannerDraft(formValues);
    setGeneration({ busy: true, error: "", elapsed: 0 });
    Keyboard.dismiss();
    try {
      const values = JSON.stringify(formValues);
      if (attempt.current?.values !== values) attempt.current = { values, id: randomUUID() };
      setPlannerAttempt(attempt.current);
      const plan = await planTrip(formValues, controller.signal, attempt.current.id);
      if (controller.signal.aborted) return;
      submitted.current = true;
      setTripPrefs(formValues);
      setSavedPlan(plan);
      setPlannerDraft(null);
      setPlannerAttempt(null);
      router.replace("/itinerary");
    } catch (error) {
      if (!controller.signal.aborted) {
        setGeneration({ busy: false, error: plannerError(error, t), elapsed: 0 });
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  const proceed = step === 0 ? routeOk : canSubmit;
  const price = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  const nextTitle = step === 3 ? "Plan my trip" : editing ? "Review trip" :
    ["Set budget", "Travel style", "Review trip"][step];
  function edit(index: number, target: "route" | "dates" | null = null) {
    setGeneration({ busy: false, error: "", elapsed: 0 });
    setStep(index);
    setEditing(true);
    setFocusTarget(target);
  }
  useEffect(() => {
    if (step === 0 && focusTarget === "route") originInput.current?.focus();
  }, [step, focusTarget]);
  function goBack() {
    if (generation.busy) {
      stopWaiting();
    } else if (editing && canSubmit) {
      setStep(3);
      setEditing(false);
    } else if (step > 0) {
      setStep(step - 1);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/state-selector");
    }
    setFocusTarget(null);
  }
  const labels = ["Where are you going?", "Set your budget", "Find your travel style", "Review your trip"];
  const extras = [
    ["group", "Travelling with", "Family, friends, solo…"],
    ["food", "Food preferences", "Vegetarian, Jain, local dishes…"],
    ["accessibility", "Getting around", "Short walks, step-free access…"],
    ["mustVisit", "Must visit", "Places to include"],
    ["avoid", "Avoid", "Crowds, steep climbs…"],
  ] as const;
  const tripStyles = [
    {
      title: "Slow escape",
      pace: "relaxed",
      interests: ["nature", "beaches"],
      image: require("../assets/images/kerala.jpg"),
    },
    {
      title: "Local culture",
      pace: "moderate",
      interests: ["food", "monuments"],
      image: require("../assets/images/jaipur.jpg"),
    },
    {
      title: "Active days",
      pace: "packed",
      interests: ["adventure", "nature"],
      image: require("../assets/images/raigad.jpg"),
    },
  ] as const;
  const preferences = [...interests, interestDraft.trim()].filter(Boolean);
  const route = [origin.trim(), destination.trim()].filter(Boolean).join(" → ") || "Choose a route";
  const duration = datesOk ? `${days} ${days === 1 ? "day" : "days"} · ${days - 1} ${days === 2 ? "night" : "nights"}` : "";
  const dates = datesOk ? pretty(startDate) + " – " + pretty(endDate) : "Check your dates";
  const times = [needs.arrival && "Arrive " + needs.arrival, needs.departure && "Depart " + needs.departure]
    .filter(Boolean).join(" · ");
  const styleSummary = [pace + " pace", days > 1 && stayType + " stay",
    transportMode === "any" ? "Flexible transport" : "Travel by " + transportMode].filter(Boolean).join(" · ");
  const budgetSummary = validBudget ? price(budgetNum) + " group budget" : "Set a group budget";
  const errorTime = (key: "arrival" | "departure") =>
    !timeOk(needs[key]) ? "Use 24-hour time, for example 18:30." :
      key === "departure" && !timesOk && timeOk(needs.arrival) ? "Departure must follow arrival." : "";
  const rows = [
    { title: "Route", Icon: Route, lines: [route, times], onEdit: () => edit(0, "route") },
    { title: "Dates", Icon: CalendarDays, lines: [dates, duration], onEdit: () => edit(0, "dates") },
    { title: "Budget", Icon: Wallet, lines: [
      budgetSummary + " · " + travelers + (travelersNum === 1 ? " traveller" : " travellers"),
      validBudget ? price(budgetNum / travelersNum) + " each · " +
        [stay && stay + "% stay", travel + "% transport", 100 - stay - travel + "% food & visits"].filter(Boolean).join(" · ") : "",
    ], onEdit: () => edit(1) },
    { title: "Travel style", Icon: Compass, lines: [
      [selectedStyle, styleSummary].filter(Boolean).join(" · "),
      preferences.join(", "),
      ...extras.map(([key, label]) => needs[key] ? label + " · " + needs[key] : ""),
      ...(needs.festivals ?? []).map(
        (f) => `Festival · ${f.eventName} (${f.choice.replace(/_/g, " ")})`,
      ),
      pilgrimageSupported && needsPilgrimage ? "Amritsar pilgrimage" : "",
    ], onEdit: () => edit(2) },
  ];
  const footerSummary = [
    route + (datesOk ? " · " + days + (days === 1 ? " day" : " days") : ""),
    budgetSummary,
    [selectedStyle || pace + " pace", travelers + (travelersNum === 1 ? " traveller" : " travellers")].join(" · "),
    route + " · " + budgetSummary,
  ][step];

  return (
    <PlanningDesk title={t("screenPlanATrip")} heading={labels[step]} steps={steps} currentStep={step}
      onBack={goBack} scrollRef={scroll} scrollKey={step}
      footer={<>
        <Text numberOfLines={2} style={s.note}>{footerSummary}</Text>
        {generation.busy ? <DeskButton title={t("screenStopWaiting")} quiet onPress={stopWaiting} /> :
          <DeskButton title={generation.error ? t("tryAgain") : nextTitle} disabled={!proceed} onPress={() => {
            Keyboard.dismiss();
            setCityField(null);
            setFocusTarget(null);
            if (step === 3) void submit();
            else {
              setStep(editing ? 3 : step + 1);
              setEditing(false);
            }
          }} />}
      </>}>
      {step === 0 && <>
        <Text style={s.note}>{t("screenChooseYourRouteAndTravelDates")}</Text>
        {!!needs.festivals?.length && (
          <View style={desk.surface}>
            <Text style={s.label}>{t("screenAcceptedFestivalConstraints")}</Text>
            {needs.festivals.map((fest) => (
              <View key={fest.eventId} style={s.between}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.copy}>{fest.eventName}</Text>
                  <Text style={s.note}>
                    {fest.start} – {fest.end} · {fest.choice.replace(/_/g, " ")}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel={`Remove ${fest.eventName} constraint`}
                  onPress={() =>
                    setNeeds((current) => ({
                      ...current,
                      festivals: (current.festivals ?? []).filter((item) => item.eventId !== fest.eventId),
                    }))
                  }
                >
                  <Text style={s.link}>{t("screenRemove")}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
        <View style={s.route}>
          <View pointerEvents="none" style={s.spine} />
          {(["origin", "destination"] as const).map((key, i) => {
            const value = i ? destination : origin;
            const update = i ? setDestination : setOrigin;
            const options = i
              ? [...new Set([...(destinationState ? [destinationState] : []),
                ...focusCities.map(city => city + ", " + place),
                ...ORIGIN_CITIES])]
              : ORIGIN_CITIES;
            const suggestions = options.filter(option =>
              option !== value && (matchesRegion(option, value) || (i && value === place))).slice(0, 8);
            return (
              <View key={key} style={{ gap: 4 }}>
                <View pointerEvents="none" style={[s.dot, i === 1 && { backgroundColor: green }]} />
                <Text style={s.label}>{i ? "To" : t("from")}</Text>
                <View style={s.field}>
                  <TextInput ref={i ? undefined : originInput} accessibilityLabel={i ? t("screenDestination") : t("screenOrigin")}
                    placeholder={i ? t("screenCityOrRegion") : t("screenDepartureCity")} value={value}
                    autoCorrect={false} onChangeText={update} onFocus={() => setCityField(key)}
                    returnKeyType="done" onSubmitEditing={() => setCityField(null)}
                    style={[s.input, s.fieldInput]} />
                  <Search color={green} size={20} style={s.fieldIcon} pointerEvents="none" />
                </View>
                {!value.trim() && <Text style={s.note}>{i ? t("screenEnterADestination") : t("screenEnterYourDepartureCity")}</Text>}
                {cityField === key && suggestions.length > 0 && (
                  <View style={desk.surface}>
                    {suggestions.map(option => (
                      <Pressable key={option} style={s.suggestion} onPress={() => {
                        update(option);
                        setCityField(null);
                        Keyboard.dismiss();
                      }}><Text style={s.copy}>{option}</Text></Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
        <View style={s.group} onLayout={event => {
          datesY.current = event.nativeEvent.layout.y;
          if (focusTarget === "dates") scroll.current?.scrollTo({ y: datesY.current, animated: false });
        }}>
          <View style={s.between}>
            <Text style={s.sub}>{t("screenTravelDates")}</Text>
            {!!duration && <Text style={[s.note, s.badge]}>{duration}</Text>}
          </View>
          <TripCalendar start={startDate} end={endDate} stacked={stacked} openStart={focusTarget === "dates"}
            onChange={(start, end) => { setStartDate(start); setEndDate(end); }} />
          {!datesOk && <Text accessibilityRole="alert" style={s.error}>{t("screenChooseAValidStartAndEndDate")}</Text>}
        </View>
        <View style={s.group}>
          <Text style={s.sub}>{t("screenArrivalAndDeparture")}</Text>
          <View style={stacked ? s.group : s.inline}>
            {(["arrival", "departure"] as const).map(key => (
              <View key={key} style={[s.group, !stacked && { flex: 1 }]}>
                <Text style={s.label}>{key === "arrival" ? t("screenArrivalTime") : t("screenDepartureTime")}</Text>
                <View style={s.field}>
                  <TextInput accessibilityLabel={key} placeholder="HH:MM" value={needs[key] ?? ""}
                    onFocus={() => setCityField(null)} maxLength={5} onChangeText={value =>
                      setNeeds(current => ({ ...current, [key]: value || undefined }))}
                    style={[s.input, s.fieldInput]} />
                  <Clock3 color={green} size={20} style={s.fieldIcon} pointerEvents="none" />
                </View>
                {!!errorTime(key) && <Text accessibilityRole="alert" style={s.error}>{errorTime(key)}</Text>}
              </View>
            ))}
          </View>
          <Text style={s.note}>{t("screenOptionalTimesHelpSpaceOutTheFirst")}</Text>
        </View>
      </>}
      {step === 1 && <>
        <View style={[desk.surface, s.between]}>
          <View><Text style={s.label}>{t("screenTravellers")}</Text><Text style={s.note}>{t("screenIncludeYourself")}</Text></View>
          <View style={s.inline}>
            <Pressable accessibilityLabel={t("screenRemoveTraveller")} style={s.square} disabled={travelersNum <= 1}
              onPress={() => setTravelers(String(Number.isSafeInteger(travelersNum) ? Math.max(1, travelersNum - 1) : 1))}>
              <Minus size={20} color={green} />
            </Pressable>
            <TextInput accessibilityLabel={t("screenTravelers")} keyboardType="number-pad" placeholder="2" value={travelers}
              onChangeText={setTravelers} style={[s.input, { width: 52, paddingHorizontal: 2, textAlign: "center", borderWidth: 0 }]} />
            <Pressable accessibilityLabel={t("screenAddTraveller")} style={s.square}
              onPress={() => setTravelers(String((Number.isSafeInteger(travelersNum) ? travelersNum : 0) + 1))}>
              <Plus size={20} color={green} />
            </Pressable>
          </View>
        </View>
        {(!Number.isSafeInteger(travelersNum) || travelersNum < 1) &&
          <Text accessibilityRole="alert" style={s.error}>{t("screenEnterAWholeNumberOfTravellersStarting")}</Text>}
        <View style={s.group}>
          <Text style={s.label}>{t("screenBudgetFor")}</Text>
          <View style={s.segment}>
            {(["group", "person"] as const).map((key, i) => (
              <Pressable key={key} accessibilityState={{ selected: unit === key }} aria-pressed={unit === key}
                style={[s.segmentButton, unit === key && { backgroundColor: G.subtle, borderColor: G.action }]}
                onPress={() => setUnit(key)}>
                <Text style={s.label}>{i ? t("screenPerPerson") : t("screenWholeTrip")}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.label}>{unit === "group" ? t("screenTripBudget") : t("screenBudgetPerPerson")}</Text>
          <View style={s.field}>
            <TextInput accessibilityLabel={t("screenBudgetInInr")} keyboardType="decimal-pad" placeholder="40000"
              value={displayedBudget} onChangeText={value => { setEnteredUnit(unit); setBudget(value); }}
              style={[s.input, s.fieldInput, { fontSize: 23, fontFamily: bold }]} />
            <Text style={[s.note, { position: "absolute", right: 12, alignSelf: "center" }]} pointerEvents="none">INR</Text>
          </View>
        </View>
        {validBudget ? <>
          <View style={[s.between, s.derived]}>
            {[
              [unit === "group" ? price(budgetNum / travelersNum) : price(budgetNum), unit === "group" ? "Per person" : "Group total"],
              [price(budgetNum / days), "Group per day"],
            ].map(([value, caption]) => (
              <View key={caption}><Text style={s.label}>{value}</Text><Text style={s.note}>{caption}</Text></View>
            ))}
          </View>
          <View onLayout={(event: LayoutChangeEvent) => { splitY.current = event.nativeEvent.layout.y; }}>
            <BudgetSplit total={budgetNum} nights={days - 1} allocation={allocation} onExpand={() =>
              scroll.current?.scrollTo({ y: splitY.current, animated: !suvidha.reducedMotion })}
              onChange={next => {
                if (days > 1) setOvernightStay(next.stay);
                setNeeds(current => ({ ...current, allocation: next }));
              }} />
          </View>
        </> : <Text accessibilityRole="alert" style={s.error}>{t("screenEnterAGroupBudgetOfAtLeast")}</Text>}
      </>}
      {step === 2 && <>
        <Text style={s.note}>{t("screenPickAStartingPointAndMakeIt")}</Text>
        <View style={{ gap: 8 }}>
          {tripStyles.map(item => {
            const selected = selectedStyle === item.title;
            return <Pressable key={item.title} accessibilityLabel={item.title}
              accessibilityState={{ selected }} aria-pressed={selected}
              onPress={() => {
                setSelectedStyle(item.title);
                setPace(item.pace);
                const custom = interests.filter(value => !styleInterests.includes(value));
                setStyleInterests(item.interests.filter(value => !custom.includes(value)));
                setInterests([...new Set([...custom, ...item.interests])]);
              }} style={[s.styleCard, selected && { borderColor: green, backgroundColor: G.subtle }]}>
              <Image source={item.image} contentFit="cover" style={{ width: stacked ? 62 : 96, alignSelf: "stretch" }} />
              <View style={{ flex: 1, paddingVertical: 9 }}>
                <Text style={s.label}>{item.title}</Text>
                <Text style={s.note}>{item.pace[0].toUpperCase() + item.pace.slice(1)} · {item.interests.join(" & ")}</Text>
              </View>
              {selected ? <View style={s.tick}><Check size={16} color={ivory} /></View> : <Circle size={20} color={G.edge} />}
            </Pressable>;
          })}
        </View>
        <View style={desk.surface}>
          <Pressable style={s.between} accessibilityState={{ expanded: customize }} aria-expanded={customize}
            accessibilityLabel={t("screenPaceStayTransport")} onPress={() => setCustomize(!customize)}>
            <View style={{ flex: 1 }}><Text style={s.label}>{t("screenPaceStayTransport")}</Text><Text style={s.note}>{styleSummary}</Text></View>
            <ChevronDown size={20} color={green} />
          </Pressable>
          {customize && <>
            <Choices label={t("screenPace")} options={PACE_OPTIONS} value={pace} onChange={setPace} />
            {days > 1 && <Choices label={t("screenStay")} options={STAY_OPTIONS} value={stayType} onChange={setStayType} />}
            <Choices label={t("screenTransport")} options={TRANSPORT_OPTIONS} value={transportMode} onChange={setTransportMode} />
          </>}
        </View>
        <View style={desk.surface}>
          <Pressable style={s.between} accessibilityState={{ expanded: details }} aria-expanded={details}
            accessibilityLabel={t("screenInterestsTripNeeds")} onPress={() => setDetails(!details)}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{t("screenInterestsTripNeeds")}</Text>
              <Text style={s.note}>{preferences.join(", ") || "Add interests and preferences"}</Text>
            </View>
            <ChevronDown size={20} color={green} />
          </Pressable>
          {details && <>
            <Text style={s.label}>{t("screenInterests")}</Text>
            <View style={s.wrap}>
              {[...new Set([...INTEREST_SUGGESTIONS, ...interests])].map(item =>
                <Choice key={item} text={item} selected={interests.includes(item)} onPress={() => toggleSuggestion(item)} />)}
            </View>
            <View style={s.inline}>
              <TextInput style={[s.input, { flex: 1 }]} accessibilityLabel={t("screenOtherInterest")} value={interestDraft}
                onChangeText={setInterestDraft} onSubmitEditing={() => addInterest(interestDraft)} placeholder={t("screenAnotherInterest")} />
              <Pressable disabled={!interestDraft.trim()} style={s.choice} onPress={() => addInterest(interestDraft)}>
                <Plus size={16} color={ink} /><Text style={s.label}>{t("screenAdd")}</Text>
              </Pressable>
            </View>
            {extras.map(([key, label, placeholder]) => <TripField key={key} label={label} placeholder={placeholder}
              value={needs[key]} maxLength={key === "group" ? 80 : key === "avoid" || key === "mustVisit" ? 300 : 160}
              onChange={value => setNeeds(current => ({ ...current, [key]: value || undefined }))} />)}
            <Text style={s.label}>{t("screenTirthaYatra")}</Text>
            {pilgrimageSupported
              ? <Choice text="Include the Amritsar pilgrimage" selected={!!needsPilgrimage}
                  onPress={() => setNeedsPilgrimage(needsPilgrimage ? undefined : "amritsar")} />
              : <Text style={s.note}>{t("screenPilgrimagePlanningIsCurrentlyAvailableForAmritsar")}</Text>}
          </>}
        </View>
      </>}
      {step === 3 && <>
        {generation.busy ? <View style={desk.surface} accessibilityState={{ busy: true }}>
          <ActivityIndicator color={green} />
          <Text accessibilityRole="header" style={s.sub}>{t("screenBuildingYourItinerary")}</Text>
          <Text style={s.note}>{PLANNER_STATUS_LINES[Math.floor(generation.elapsed / 5) % PLANNER_STATUS_LINES.length]}</Text>
          <Text style={s.note}>Elapsed {generation.elapsed}s · Your request is running</Text>
          <Text style={s.note}>{t("screenStoppingKeepsYourDetailsTheServerMay")}</Text>
        </View> : generation.error ? <View style={desk.surface}>
          <Text accessibilityRole="alert" style={s.error}>{generation.error}</Text>
          <DeskButton title={t("screenEditTripDetails")} quiet onPress={() => edit(0)} />
        </View> : null}
        <View style={[desk.surface, { paddingVertical: 0, gap: 0 }]}>
          {rows.map(({ title, Icon, lines, onEdit }, i) => (
            <View key={title} style={[s.reviewRow, i > 0 && { borderTopWidth: 1, borderColor: G.line }]}>
              <Icon size={20} color={green} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.label}>{title}</Text>
                {lines.filter(Boolean).map((line, j) => <Text key={j} style={s.note}>{line}</Text>)}
              </View>
              <Pressable accessibilityLabel={"Edit " + title} disabled={generation.busy}
                onPress={onEdit} style={s.center}><Text style={s.link}>{t("screenEdit")}</Text></Pressable>
            </View>
          ))}
        </View>
        <View style={s.notice}>
          <TriangleAlert size={20} color={G.warning} />
          <Text style={[s.note, { color: G.warning, flex: 1 }]}>{t("screenTravelCostsAndVisitTimesAreEstimates")}</Text>
        </View>
      </>}
    </PlanningDesk>
  );
}

const s = StyleSheet.create({
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  wrap: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  center: { alignItems: "center", justifyContent: "center" },
  group: { gap: 6 },
  sub: { ...typeStyles.section, color: ink },
  label: { ...typeStyles.action, fontSize: 15, color: ink },
  copy: { ...typeStyles.body, color: ink },
  note: { ...typeStyles.secondary, color: G.secondary },
  link: { ...typeStyles.secondary, fontFamily: bold, color: green },
  error: { ...typeStyles.secondary, color: G.danger },
  route: { paddingLeft: 22, gap: 10 },
  spine: { position: "absolute", left: 5, top: 33, bottom: 22, width: 1, backgroundColor: G.edge },
  dot: { position: "absolute", left: -22, top: 34, width: 11, height: 11, borderRadius: 6,
    backgroundColor: G.canvas, borderWidth: 2, borderColor: green },
  field: { position: "relative", justifyContent: "center" },
  fieldIcon: { position: "absolute", right: 12 },
  fieldInput: { paddingRight: 42 },
  suggestion: { justifyContent: "center", paddingHorizontal: 8 },
  input: { ...desk.input, fontFamily: FONT_FAMILY.sans, fontSize: 16, borderRadius: 12 },
  badge: { color: green, backgroundColor: G.subtle, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  square: { alignItems: "center", justifyContent: "center", backgroundColor: G.surface,
    borderWidth: 1, borderColor: G.edge, borderRadius: 10 },
  segment: { flexDirection: "row", padding: 3, gap: 4, backgroundColor: G.surface,
    borderRadius: 12, borderWidth: 1, borderColor: G.edge },
  segmentButton: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 8,
    borderWidth: 1, borderColor: "transparent", padding: 5 },
  derived: { padding: 10, borderRadius: 12, backgroundColor: G.subtle },
  choice: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
    borderWidth: 1, borderColor: G.edge, borderRadius: 10, backgroundColor: G.surface, paddingHorizontal: 12, maxWidth: "100%" },
  choiceText: { fontFamily: bold, color: ink, fontSize: 14, textTransform: "capitalize", flexShrink: 1 },
  active: { backgroundColor: green, borderColor: green },
  styleCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingRight: 10, overflow: "hidden",
    minHeight: 82, borderRadius: 12, borderWidth: 1, borderColor: G.edge, backgroundColor: G.surface },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: green, alignItems: "center", justifyContent: "center" },
  reviewRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 12, backgroundColor: "#FAEDD5" },
});
