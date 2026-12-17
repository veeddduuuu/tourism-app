import { Image } from "expo-image";
import Text from "@/components/common/ReadableText";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions, ScrollView, StyleSheet, View } from "react-native";
import { TextInput, Pressable } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import * as Haptics from "expo-haptics";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Plus,
  MapPin,
  Route,
  Users,
  Wallet,
  SlidersHorizontal,
  ChevronDown,
  Pencil,
  CalendarDays,
} from "lucide-react-native";
import BudgetSplit from "../components/trip/BudgetSplit";
import TripCalendar, { pretty } from "../components/trip/TripCalendar";
import { citiesForState, ORIGIN_CITIES } from "../constants/tripCities";
import { useApiQuery } from "../hooks/useApiQuery";
import { getCities } from "../services/endpoints";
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

const ink = "#17264A",
  green = "#12665B",
  ivory = "#FFFDF7";
const bold = "PlusJakartaSans_700Bold",
  body = "PlusJakartaSans_500Medium",
  serif = "PlayfairDisplay_700Bold";
function Choice({ text, selected, onPress }: { text: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityState={{ selected }} onPress={onPress} style={[s.choice, selected && s.active]}>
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
  const suvidha = useSuvidha();
  // Optional target month (1–12), e.g. from "Plan a trip for this festival".
  const params = useLocalSearchParams<{
    month?: string;
    pace?: string;
    resume?: string;
    draft?: string;
    city?: string;
    review?: string;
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
  const wide = width >= 880;
  const [styleInterests, setStyleInterests] = useState<string[]>([]);
  const [customize, setCustomize] = useState(false);
  const [details, setDetails] = useState(false);
  const [times, setTimes] = useState(!!previous?.constraints?.arrival || !!previous?.constraints?.departure);
  const [expanded, setExpanded] = useState(false);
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
  const [startDate, setStartDate] = useState(previous?.startDate ?? toISODate(defaultStart));
  const [endDate, setEndDate] = useState(previous?.endDate ?? toISODate(addDays(defaultStart, 3)));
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

  const [step, setStep] = useState(previous && params.review === "1" ? 3 : 0);
  const [unit, setUnit] = useState("group");
  const [enteredUnit, setEnteredUnit] = useState("group");
  const [needs, setNeeds] = useState<NonNullable<TripPrefs["constraints"]>>(previous?.constraints ?? {});
  const steps = ["Route", "Budget", "Style", "Review"];
  const days = 1 + (Date.parse(endDate) - Date.parse(startDate)) / 86400000;
  const travel = Math.min(needs.allocation?.travel ?? 25, days === 1 ? 95 : 90);
  const stay = days === 1 ? 0 : Math.min(needs.allocation?.stay || 35, 95 - travel);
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
      interests: interestDraft.trim() ? [...new Set([...interests, interestDraft.trim()])] : interests,
      stayType,
      transportMode,
  }), [destination, origin, startDate, endDate, budgetNum, travelersNum, pace, needs,
    allocation, interests, interestDraft, stayType, transportMode]);

  // An unfinished form must never become the input for /itinerary.
  const submitted = useRef(false);
  const initialValues = useRef(JSON.stringify(formValues));
  useEffect(() => navigation.addListener("beforeRemove", () => {
    if (!submitted.current && canSubmit && JSON.stringify(formValues) !== initialValues.current) {
      setPlannerDraft(formValues);
    }
  }), [navigation, formValues, canSubmit, setPlannerDraft]);

  const submit = () => {
    if (!canSubmit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    avatar.react("planStart", { destination: destination.trim() });
    submitted.current = true;
    setPlannerDraft(null);
    setTripPrefs(formValues);
    setSavedPlan(null);
    router.replace("/itinerary" as any);
  };

  const proceed = step === 0 ? routeOk : canSubmit;
  const price = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  const nextTitle =
    step === 3
      ? "Plan My Trip"
      : editing
        ? "Review trip"
        : ["Set budget", "Travel style", "Review trip"][step];
  const edit = (i: number) => {
    setStep(i);
    setEditing(true);
  };
  const goBack = () => {
    if (step === 0 && !editing) {
      if (router.canGoBack()) router.back();
      else router.replace("/state-selector");
      return;
    }
    if (editing && canSubmit) {
      setStep(3);
      setEditing(false);
      return;
    }
    if (step > 0) setStep(step - 1);
    else if (router.canGoBack()) router.back();
  };
  const labels = [
    "Where are you going?",
    "Who's coming along?",
    "Find your travel style",
    "Your trip at a glance",
  ];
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
  const dates = pretty(startDate) + " – " + pretty(endDate);
  const summary = [
    [
      route,
      dates,
      [needs.arrival && "Arrive " + needs.arrival, needs.departure && "Depart " + needs.departure]
        .filter(Boolean)
        .join(" · "),
    ],
    [
      price(budgetNum) + " for " + travelersNum + (travelersNum === 1 ? " traveller" : " travellers"),
      price(budgetNum / travelersNum) + " per person · " + price(budgetNum / days) + " per day",
      [stay ? stay + "% stay" : "", travel + "% transport", 100 - stay - travel + "% food & visits"]
        .filter(Boolean)
        .join(" · "),
    ],
    [
      pace + " pace · " + stayType + " stay",
      transportMode === "any" ? "Flexible transport" : "Travel by " + transportMode,
      preferences.join(", "),
      ...extras.map(([key, label]) => (needs[key] ? label + " · " + needs[key] : "")),
    ],
  ];
  const ticket = (
    <View style={s.ticket}>
      <Image
        accessibilityLabel="Illustrated India travel poster"
        source={require("../assets/images/aaroh-travel-poster.jpg")}
        style={{ width: "100%", height: Math.min(230, width * 0.18) }}
      />
      <View style={{ padding: 22, gap: 15 }}>
        <View style={s.inline}>
          <Route size={20} color="#FFCE62" />
          <Text style={s.ticketLabel}>YOUR JOURNEY</Text>
        </View>
        <Text style={{ color: ivory, fontFamily: serif, fontSize: 27 }}>{route}</Text>
        <View style={{ borderTopWidth: 1, borderStyle: "dashed", borderColor: "#9099AF" }} />
        {[
          [CalendarDays, dates],
          [Users, travelers + " travelling · " + days + (days === 1 ? " day" : " days")],
          [Wallet, validBudget ? price(budgetNum) + " total" : "Set your budget"],
          [
            SlidersHorizontal,
            [pace, stayType, transportMode === "any" ? "Flexible" : transportMode].join("  ·  "),
          ],
        ].map(([Icon, text]) => {
          const TicketIcon = Icon as typeof Users;
          return (
            <View key={String(text)} style={s.inline}>
              <TicketIcon color="#ffce62" size={18} />
              <Text style={{ color: ivory, fontFamily: body, fontSize: 15, flexShrink: 1 }}>
                {String(text)}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
  const actions = (
    <View style={s.actions}>
      <Pressable style={s.back} onPress={goBack}>
        <ArrowLeft size={18} color={ink} />
        <Text style={s.label}>Back</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={nextTitle}
        style={s.primary}
        disabled={!proceed}
        onPress={() => {
          if (step === 3) submit();
          else {
            setStep(editing ? 3 : step + 1);
            setEditing(false);
            setExpanded(false);
          }
        }}
      >
        <Text style={[s.label, { flexShrink: 1 }]}>{nextTitle}</Text>
        <ArrowRight color={ink} size={19} />
      </Pressable>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FAF5E9" }}>
      <ScrollView
        key={step}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, wide && { paddingHorizontal: 36, paddingTop: 34 }]}
      >
        <View style={[s.inline, { gap: 6 }]}>
          {steps.map((label, i) => (
            <Pressable
              key={label}
              accessibilityLabel={"Step " + (i + 1) + " " + label}
              disabled={i >= step}
              style={[s.step, { borderColor: i <= step ? green : "#D6D0C5" }]}
              onPress={() => {
                setEditing(false);
                setStep(i);
              }}
            >
              <Text style={[s.note, { fontFamily: bold, color: i <= step ? green : ink }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? 48 : 12 }}>
          <View style={{ gap: 21, minWidth: 0, ...(wide ? { flex: 1.55 } : {}) }}>
            <Text
              accessibilityRole="header"
              style={{ fontFamily: serif, fontSize: wide ? 41 : 31, color: ink }}
            >
              {labels[step]}
            </Text>
            {step === 0 && (
              <>
                <View style={s.route}>
                  {(["Origin", "Destination"] as const).map((label, i) => {
                    const value = i ? destination : origin;
                    const update = i ? setDestination : setOrigin;
                    const options = i
                      ? focusCities.length
                        ? [place, ...focusCities.slice(0, 4).map((c) => c + ", " + place)]
                        : []
                      : ORIGIN_CITIES.slice(0, width < 480 ? 3 : 5);
                    return (
                      <View key={label} style={s.inline}>
                        <View style={{ alignSelf: "flex-start", marginTop: 37 }}>
                          <MapPin color={i ? "#B94732" : green} size={22} />
                        </View>
                        <View style={{ flex: 1, gap: 4 }}>
                          <TripField
                            label={label}
                            value={value}
                            onChange={update}
                            placeholder={i ? "City or region" : "Departure city"}
                          />
                          {!!options.length && (
                            <View style={s.wrap}>
                              {options.map((item) => (
                                <Pressable
                                  key={item}
                                  onPress={() => update(item)}
                                  style={{ justifyContent: "center", paddingHorizontal: 3 }}
                                >
                                  <Text
                                    style={[
                                      s.note,
                                      {
                                        color: green,
                                        fontFamily: item === value ? bold : body,
                                        textDecorationLine: item === value ? "underline" : "none",
                                      },
                                    ]}
                                  >
                                    {item.split(",")[0]}
                                  </Text>
                                </Pressable>
                              ))}
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
                <View style={s.group}>
                  <View style={s.between}>
                    <Text style={s.sub}>Travel dates</Text>
                    <Text style={s.note}>
                      {days} {days === 1 ? "day" : "days"} · {days - 1} nights
                    </Text>
                  </View>
                  <TripCalendar
                    start={startDate}
                    end={endDate}
                    onChange={(a, b) => {
                      setStartDate(a);
                      setEndDate(b);
                    }}
                  />
                  <Pressable
                    style={s.inline}
                    accessibilityState={{ expanded: times }}
                    onPress={() => setTimes(!times)}
                  >
                    <ChevronDown size={17} color={green} />
                    <Text style={s.link}>Arrival and departure times</Text>
                  </Pressable>
                  {times && (
                    <View style={s.inline}>
                      {(["arrival", "departure"] as const).map((key) => (
                        <View key={key} style={{ flex: 1 }}>
                          <TripField
                            label={key === "arrival" ? "Arrival" : "Departure"}
                            identifier={key}
                            placeholder="HH:MM"
                            value={needs[key]}
                            maxLength={5}
                            onChange={(v) => setNeeds({ ...needs, [key]: v || undefined })}
                          />
                        </View>
                      ))}
                    </View>
                  )}
                  {!timesOk && (
                    <Text style={s.error}>Use local time like 18:30. Departure must follow arrival.</Text>
                  )}
                </View>
              </>
            )}
            {step === 1 && (
              <>
                <View style={s.between}>
                  <Text style={s.sub}>Travellers</Text>
                  <View style={[s.inline, s.stepper]}>
                    <Pressable
                      accessibilityLabel="Remove traveller"
                      style={s.center}
                      disabled={travelersNum <= 1}
                      onPress={() =>
                        setTravelers(
                          String(Number.isSafeInteger(travelersNum) ? Math.max(1, travelersNum - 1) : 1),
                        )
                      }
                    >
                      <Minus color={ink} size={20} />
                    </Pressable>
                    <TextInput
                      accessibilityLabel="Travelers"
                      keyboardType="number-pad"
                      placeholder="2"
                      value={travelers}
                      onChangeText={(v) => setTravelers(v)}
                      style={[s.input, { width: 70, textAlign: "center", borderWidth: 0 }]}
                    />
                    <Pressable
                      accessibilityLabel="Add traveller"
                      style={s.center}
                      onPress={() =>
                        setTravelers(String((Number.isSafeInteger(travelersNum) ? travelersNum : 0) + 1))
                      }
                    >
                      <Plus color={ink} size={20} />
                    </Pressable>
                  </View>
                </View>
                {(!Number.isSafeInteger(travelersNum) || travelersNum < 1) && (
                  <Text style={s.error}>Travellers must be a whole number of at least 1.</Text>
                )}
                <View style={s.rule} />
                <Choices
                  label="Budget in rupees"
                  value={unit}
                  options={[
                    { key: "group", label: "Whole trip" },
                    { key: "person", label: "Per person" },
                  ]}
                  onChange={setUnit}
                />
                <TextInput
                  accessibilityLabel="Budget in INR"
                  keyboardType="numeric"
                  placeholder="40000"
                  style={[s.input, { fontSize: 26, fontFamily: bold, minHeight: 64 }]}
                  value={displayedBudget}
                  onChangeText={(value) => {
                    setEnteredUnit(unit);
                    setBudget(value);
                  }}
                />
                {canSubmit ? (
                  <>
                    <View style={[s.wrap, { justifyContent: "space-between" }]}>
                      {[
                        [price(budgetNum), "Whole trip"],
                        [price(budgetNum / travelersNum), "Per person"],
                        [price(budgetNum / days), "Group per day"],
                      ].map(([n, label]) => (
                        <View key={label} style={s.group}>
                          <Text style={s.note}>{label}</Text>
                          <Text style={s.sub}>{n}</Text>
                        </View>
                      ))}
                    </View>
                    <BudgetSplit
                      total={budgetNum}
                      nights={days - 1}
                      allocation={allocation}
                      onChange={(next) => setNeeds({ ...needs, allocation: next })}
                    />
                  </>
                ) : (
                  <Text style={s.error}>
                    Enter a group budget of at least ₹5,000 and a valid traveller count.
                  </Text>
                )}
              </>
            )}
            {step === 2 && (
              <>
                <View style={s.group}>
                  <Text style={s.label}>Choose a starting point</Text>
                  <View
                    style={[
                      s.inline,
                      { alignItems: "stretch", gap: 8, flexDirection: width < 540 ? "column" : "row" },
                    ]}
                  >
                    {tripStyles.map((item) => {
                      const selected =
                        pace === item.pace && item.interests.every((value) => interests.includes(value));
                      return (
                        <Pressable
                          key={item.title}
                          accessibilityLabel={item.title}
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setPace(item.pace);
                            const custom = interests.filter((value) => !styleInterests.includes(value));
                            setStyleInterests(item.interests.filter((value) => !custom.includes(value)));
                            setInterests([...new Set([...custom, ...item.interests])]);
                          }}
                          style={[
                            s.styleCard,
                            width >= 540 ? { flex: 1 } : { flexDirection: "row" },
                            selected && { borderColor: green, backgroundColor: "#e0efe8" },
                          ]}
                        >
                          <Image
                            source={item.image}
                            contentFit="cover"
                            style={
                              width >= 540
                                ? { width: "100%", height: 96 }
                                : { width: 94, height: "100%", minHeight: 76 }
                            }
                          />
                          <View style={{ gap: 4, padding: 10, flexShrink: 1 }}>
                            <Text style={s.label}>{item.title}</Text>
                            <Text style={s.note}>
                              {item.pace} · {item.interests.join(" & ")}
                            </Text>
                          </View>
                          {selected && (
                            <View style={s.tick}>
                              <Check color={ivory} size={15} />
                            </View>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <Pressable
                  style={s.between}
                  accessibilityState={{ expanded: customize }}
                  onPress={() => setCustomize(!customize)}
                >
                  <View style={{ gap: 4, flex: 1 }}>
                    <Text style={s.link}>Pace, stay & transport</Text>
                    <Text style={s.copy}>
                      {pace} · {stayType} · {transportMode === "any" ? "flexible transport" : transportMode}
                    </Text>
                  </View>
                  <ChevronDown
                    color={green}
                    size={20}
                    style={{ transform: [{ rotate: customize ? "180deg" : "0deg" }] }}
                  />
                </Pressable>
                {customize && (
                  <>
                    <Choices label="Pace" options={PACE_OPTIONS} value={pace} onChange={setPace} />
                    <Choices label="Stay" options={STAY_OPTIONS} value={stayType} onChange={setStayType} />
                    <Choices
                      label="Transport"
                      options={TRANSPORT_OPTIONS}
                      value={transportMode}
                      onChange={setTransportMode}
                    />
                  </>
                )}
                <View style={s.rule} />
                <View style={s.group}>
                  <Text style={s.sub}>What draws you in?</Text>
                  <View style={s.wrap}>
                    {[...new Set([...INTEREST_SUGGESTIONS, ...interests])].map((item) => (
                      <Choice
                        key={item}
                        text={item}
                        selected={interests.includes(item)}
                        onPress={() => toggleSuggestion(item)}
                      />
                    ))}
                  </View>
                  <View style={s.inline}>
                    <TextInput
                      style={[s.input, { flex: 1 }]}
                      accessibilityLabel="Other interest"
                      value={interestDraft}
                      onChangeText={setInterestDraft}
                      onSubmitEditing={() => addInterest(interestDraft)}
                      placeholder="Another interest"
                    />
                    <Pressable
                      disabled={!interestDraft.trim()}
                      style={s.choice}
                      onPress={() => addInterest(interestDraft)}
                    >
                      <Plus size={16} color={ink} />
                      <Text style={s.label}>Add</Text>
                    </Pressable>
                  </View>
                </View>
                <Pressable
                  style={s.inline}
                  accessibilityState={{ expanded: details }}
                  onPress={() => setDetails(!details)}
                >
                  <ChevronDown color={green} size={18} />
                  <Text style={s.link}>Must-visits, food and accessibility</Text>
                </Pressable>
                {details &&
                  extras.map(([key, label, placeholder]) => (
                    <TripField
                      key={key}
                      label={label}
                      placeholder={placeholder}
                      value={needs[key]}
                      maxLength={key === "group" ? 80 : key === "avoid" || key === "mustVisit" ? 300 : 160}
                      onChange={(v) => setNeeds({ ...needs, [key]: v || undefined })}
                    />
                  ))}
              </>
            )}
            {step === 3 &&
              summary.map((lines, i) => (
                <View style={s.group} key={i}>
                  <View style={s.between}>
                    <Text style={s.label}>{steps[i]}</Text>
                    <Pressable
                      accessibilityLabel={"Edit " + steps[i]}
                      style={s.inline}
                      onPress={() => edit(i)}
                    >
                      <Pencil size={16} color={green} />
                      <Text style={s.link}>Edit</Text>
                    </Pressable>
                  </View>
                  {lines.map((line, j) =>
                    line ? (
                      <Text key={j} style={j === 0 ? s.sub : s.copy}>
                        {line}
                      </Text>
                    ) : null,
                  )}
                  <View style={s.rule} />
                </View>
              ))}
            {wide && actions}
          </View>
          {wide ? <View style={{ flex: 1 }}>{ticket}</View> : null}
        </View>
      </ScrollView>
      {!wide && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8, borderTopWidth: 1, borderColor: "#ded7c9" }}>
          {step < 3 && (
            <Pressable
              style={s.between}
              onPress={() => setExpanded(!expanded)}
              accessibilityState={{ expanded }}
            >
              <Text numberOfLines={1} style={[s.note, { flex: 1 }]}>
                {route} · {days}d
              </Text>
              <ChevronDown size={18} color={green} />
            </Pressable>
          )}
          {expanded && step < 3 && (
            <Text style={s.note}>
              {dates} · {travelers} travelling · {canSubmit ? price(budgetNum) : "Budget pending"}
            </Text>
          )}
          {actions}
        </View>
      )}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { width: "100%", maxWidth: 1150, padding: 18, paddingBottom: 44, alignSelf: "center", gap: 22 },
  inline: { flexDirection: "row", gap: 10, alignItems: "center" },
  between: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  step: { flex: 1, borderTopWidth: 3, justifyContent: "center", alignItems: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  sub: { fontFamily: serif, fontSize: 23, color: ink },
  copy: { fontFamily: body, fontSize: 16, lineHeight: 24, color: ink },
  label: { fontFamily: bold, fontSize: 15, color: ink },
  link: { fontFamily: bold, fontSize: 15, color: green, flexShrink: 1 },
  note: { fontFamily: body, fontSize: 13, lineHeight: 20, color: "#485469" },
  error: { fontFamily: bold, fontSize: 14, color: "#9C3025" },
  styleCard: {
    overflow: "hidden",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#c7bfae",
    backgroundColor: ivory,
    minWidth: 0,
  },
  tick: {
    position: "absolute",
    top: 7,
    left: 7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: green,
    alignItems: "center",
    justifyContent: "center",
  },
  ticket: { backgroundColor: ink, borderRadius: 18, overflow: "hidden" },
  ticketLabel: { fontFamily: bold, fontSize: 12, letterSpacing: 2, color: "#ffce62" },
  group: { gap: 10 },
  route: { gap: 12 },
  input: {
    borderColor: "#878579",
    borderRadius: 10,
    backgroundColor: ivory,
    fontFamily: body,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 50,
    minWidth: 0,
    color: ink,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#938c7d",
    backgroundColor: ivory,
    paddingVertical: 9,
    paddingHorizontal: 14,
    gap: 5,
    borderRadius: 10,
    maxWidth: "100%",
  },
  active: { backgroundColor: green, borderColor: green },
  choiceText: {
    fontFamily: bold,
    color: ink,
    fontSize: 14,
    lineHeight: 21,
    textTransform: "capitalize",
    flexShrink: 1,
  },
  stepper: { backgroundColor: ivory, borderWidth: 1, borderRadius: 12, borderColor: "#878579" },
  rule: { borderTopWidth: 1, borderColor: "#ded7c9", marginTop: 6 },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 6,
  },
  back: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
  primary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
    flexShrink: 1,
    borderRadius: 12,
    backgroundColor: "#f5b82e",
    minHeight: 50,
  },
});
