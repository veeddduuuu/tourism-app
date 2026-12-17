import React, { useEffect, useMemo, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";

import PressableScale from "../components/common/PressableScale";
import TripCalendar from "../components/trip/TripCalendar";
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

type SegmentProps<T extends string> = {
  options: { key: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  accent: string;
  wrap?: boolean;
};

function Segmented<T extends string>({ options, value, onChange, accent, wrap }: SegmentProps<T>) {
  return (
    <View style={[styles.segmentRow, wrap && styles.segmentWrap]}>
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <PressableScale
            key={opt.key}
            haptic={false}
            accessibilityState={{ selected: active }}
            aria-pressed={active}
            style={[
              styles.segment,
              wrap && styles.segmentWrapItem,
              active && { backgroundColor: accent, borderColor: accent },
            ]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(opt.key);
            }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

type FieldProps = {
  label: string;
  children: React.ReactNode;
  hint?: string;
  flex?: number;
};

function Field({ label, children, hint, flex }: FieldProps) {
  return (
    <View style={[styles.field, flex != null && { flex }]}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export default function TripPreferences() {
  const suvidha = useSuvidha();
  // Optional target month (1â€“12), e.g. from "Plan a trip for this festival".
  const params = useLocalSearchParams<{ month?: string; pace?: string; resume?: string; city?: string }>();
  const monthParam = Number(params.month);
  const targetMonth = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12 ? monthParam : null;
  const destinationState = useAppStore((s) => s.destinationState);
  const tripPrefs = useAppStore((s) => s.tripPrefs);
  const previous = params.resume === "1" ? tripPrefs : null;
  const setTripPrefs = useAppStore((s) => s.setTripPrefs);
  const setSavedPlan = useAppStore((s) => s.setSavedPlan);

  const accent = "#18234B";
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
  const [travelers, setTravelers] = useState(String(previous?.travelers ?? 2));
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

  const [step, setStep] = useState(0);
  const [unit, setUnit] = useState("group");
  const [needs, setNeeds] = useState<NonNullable<TripPrefs["constraints"]>>(previous?.constraints ?? {});
  const steps = ["Route & dates", "Travel style", "Review"];
  const days = 1 + (Date.parse(endDate) - Date.parse(startDate)) / 86400000;
  const timeOk = (time?: string) => !time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const timesOk =
    timeOk(needs.arrival) &&
    timeOk(needs.departure) &&
    (days !== 1 || !needs.arrival || !needs.departure || needs.departure > needs.arrival);
  const amount = Number(budget.replace(/,/g, ""));
  const travelersNum = Number(travelers);
  const budgetNum = amount * (unit === "group" ? 1 : travelersNum);
  const datesOk = isValidISODate(startDate) && isValidISODate(endDate) && endDate >= startDate;

  const routeOk = destination.trim().length > 0 && origin.trim().length > 0 && datesOk && timesOk;
  const canSubmit =
    routeOk &&
    Number.isFinite(budgetNum) &&
    budgetNum >= 5000 &&
    Number.isSafeInteger(travelersNum) &&
    travelersNum >= 1;

  const addInterest = (raw: string) => {
    const value = raw.trim().toLowerCase();
    if (!value) return;
    setInterests((prev) => (prev.includes(value) ? prev : [...prev, value]));
    setInterestDraft("");
  };

  const removeInterest = (key: string) => {
    setInterests((prev) => prev.filter((i) => i !== key));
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

  const submit = () => {
    if (!canSubmit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    avatar.react("planStart", { destination: destination.trim() });
    setTripPrefs({
      destination: destination.trim(),
      origin: origin.trim(),
      startDate,
      endDate,
      budget: budgetNum,
      currency: "INR",
      travelers: travelersNum,
      pace,
      constraints: needs,
      interests: interestDraft.trim() ? [...new Set([...interests, interestDraft.trim()])] : interests,
      stayType,
      transportMode,
    });
    setSavedPlan(null);
    router.replace("/itinerary" as any);
  };

  const proceed = step === 0 ? routeOk : canSubmit;
  const nextTitle = step === 0 ? "Travel style" : step === 1 ? "Review trip" : "Plan My Trip";
  const price = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView key={step} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.row}>
          {steps.map((name, i) => (
            <PressableScale
              key={name}
              disabled={i > step}
              onPress={() => setStep(i)}
              style={{
                flex: 1,
                borderTopWidth: 4,
                borderColor: i <= step ? "#176354" : "#dedacd",
                paddingVertical: 10,
              }}
            >
              <Text style={[styles.label, { fontSize: 13 }]}>{name}</Text>
            </PressableScale>
          ))}
        </View>
        <Text style={[styles.section, { fontSize: 30 }]}>
          {["Where are you going?", "Make it yours", "Your trip at a glance"][step]}
        </Text>
        {step === 0 && (
          <>
            <View style={[styles.card, styles.routeCard]}>
              <Text accessibilityRole="header" style={styles.section}>
                Your route
              </Text>
              <View style={styles.row}>
                <Field label="Destination" flex={1}>
                  <TextInput
                    style={styles.input}
                    value={destination}
                    onChangeText={setDestination}
                    accessibilityLabel="Destination"
                    placeholder="City or region"
                    placeholderTextColor="#53566B"
                    autoCapitalize="words"
                  />
                </Field>
                <Field label="Origin" flex={1}>
                  <TextInput
                    style={styles.input}
                    value={origin}
                    onChangeText={setOrigin}
                    accessibilityLabel="Origin"
                    placeholder="Departure city"
                    placeholderTextColor="#53566B"
                    autoCapitalize="words"
                  />
                </Field>
              </View>

              {focusCities.length > 0 ? (
                <View style={styles.quickRow}>
                  <Text style={styles.label}>Explore</Text>
                  <PressableScale
                    haptic={false}
                    style={[
                      styles.quickChip,
                      destination === place && { borderColor: accent, backgroundColor: accent + "22" },
                    ]}
                    onPress={() => setDestination(place)}
                  >
                    <Text style={styles.quickText}>Whole {place}</Text>
                  </PressableScale>
                  {focusCities.slice(0, 5).map((city) => (
                    <PressableScale
                      key={city}
                      haptic={false}
                      style={[
                        styles.quickChip,
                        destination === `${city}, ${place}` && {
                          borderColor: accent,
                          backgroundColor: accent + "22",
                        },
                      ]}
                      onPress={() => setDestination(`${city}, ${place}`)}
                    >
                      <Text style={styles.quickText}>{city}</Text>
                    </PressableScale>
                  ))}
                </View>
              ) : null}

              <View style={styles.quickRow}>
                <Text style={styles.label}>From</Text>
                {ORIGIN_CITIES.slice(0, 6).map((city) => (
                  <PressableScale
                    key={city}
                    haptic={false}
                    style={[
                      styles.quickChip,
                      origin === city && { borderColor: accent, backgroundColor: accent + "22" },
                    ]}
                    onPress={() => setOrigin(city)}
                  >
                    <Text style={styles.quickText}>{city}</Text>
                  </PressableScale>
                ))}
              </View>
            </View>

            <View style={[styles.card, styles.datesCard]}>
              <Text accessibilityRole="header" style={styles.section}>
                Travel dates
              </Text>
              <TripCalendar
                start={startDate}
                end={endDate}
                onChange={(a, b) => {
                  setStartDate(a);
                  setEndDate(b);
                }}
              />
              <Text style={styles.preferenceHint}>
                {days} {days === 1 ? "day" : "days"} · {days - 1} nights
              </Text>
              <View style={styles.row}>
                {(["arrival", "departure"] as const).map((key) => (
                  <Field
                    key={key}
                    flex={1}
                    label={key === "arrival" ? "Arrival · optional" : "Departure · optional"}
                  >
                    <TextInput
                      accessibilityLabel={key}
                      style={styles.input}
                      value={needs[key] ?? ""}
                      maxLength={5}
                      placeholder="HH:MM"
                      onChangeText={(v) => setNeeds({ ...needs, [key]: v || undefined })}
                    />
                  </Field>
                ))}
              </View>
              <Text style={styles.fieldHint}>Use 24-hour local time at your destination.</Text>
              {!timesOk && (
                <Text style={styles.errorHint}>
                  Enter times like 18:30. For a day trip, depart after arrival.
                </Text>
              )}
            </View>
          </>
        )}
        {step === 1 && (
          <>
            <View style={[styles.card, styles.budgetCard]}>
              <Text accessibilityRole="header" style={styles.section}>
                Budget and travelers
              </Text>
              <Segmented
                options={[
                  { key: "group", label: "Whole trip" },
                  { key: "person", label: "Per person" },
                ]}
                value={unit}
                onChange={setUnit}
                accent={accent}
              />
              <View style={styles.row}>
                <Field label="Budget (INR)" flex={1.4}>
                  <TextInput
                    style={styles.input}
                    value={budget}
                    onChangeText={setBudget}
                    accessibilityLabel="Budget in INR"
                    placeholder="40000"
                    placeholderTextColor="#53566B"
                    keyboardType="numeric"
                  />
                </Field>
                <Field label="Travelers" flex={0.8}>
                  <TextInput
                    style={styles.input}
                    value={travelers}
                    onChangeText={setTravelers}
                    accessibilityLabel="Travelers"
                    placeholder="2"
                    placeholderTextColor="#53566B"
                    keyboardType="number-pad"
                  />
                </Field>
              </View>
            </View>

            {canSubmit && (
              <Text style={styles.preferenceHint}>
                {price(budgetNum)} total · {price(budgetNum / travelersNum)} per person ·{" "}
                {price(budgetNum / days)} per day for the group
              </Text>
            )}
            {!Number.isFinite(budgetNum) || budgetNum < 5000 ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorHint}>
                The minimum group budget is ₹5,000.
              </Text>
            ) : null}
            {!Number.isSafeInteger(travelersNum) || travelersNum < 1 ? (
              <Text accessibilityLiveRegion="polite" style={styles.errorHint}>
                Travelers must be a whole number of at least 1.
              </Text>
            ) : null}
            <View style={styles.card}>
              <Text accessibilityRole="header" style={styles.section}>
                Travel preferences
              </Text>
              <Text style={styles.preferenceHint}>
                Keep the defaults or tailor your pace, stay, and interests.
              </Text>

              <Text style={styles.label}>Pace</Text>
              <Segmented options={PACE_OPTIONS} value={pace} onChange={setPace} accent={accent} />
              {!previous && suvidha.relaxedPace && pace === "relaxed" && (
                <Text style={styles.fieldHint}>
                  Suvidha relaxed pace is your default. You can change it below.
                </Text>
              )}

              <Text style={[styles.label, { marginTop: 12 }]}>Stay type</Text>
              <Segmented
                options={STAY_OPTIONS}
                value={stayType}
                onChange={setStayType}
                accent={accent}
                wrap
              />

              <Text style={[styles.label, { marginTop: 12 }]}>Transport</Text>
              <Segmented
                options={TRANSPORT_OPTIONS}
                value={transportMode}
                onChange={setTransportMode}
                accent={accent}
                wrap
              />

              <Text style={[styles.label, { marginTop: 12 }]}>Interests</Text>
              <View style={styles.interestInputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={interestDraft}
                  onChangeText={setInterestDraft}
                  placeholder="Type an interest, then add"
                  placeholderTextColor="#53566B"
                  onSubmitEditing={() => addInterest(interestDraft)}
                  returnKeyType="done"
                />
                <PressableScale
                  style={[styles.addBtn, { backgroundColor: accent }]}
                  onPress={() => addInterest(interestDraft)}
                >
                  <Text style={styles.addBtnText}>Add</Text>
                </PressableScale>
              </View>

              {interests.length > 0 ? (
                <View style={styles.tagRow}>
                  {interests.map((item) => (
                    <PressableScale
                      key={item}
                      haptic={false}
                      style={[styles.tag, { borderColor: accent, backgroundColor: accent + "22" }]}
                      onPress={() => removeInterest(item)}
                    >
                      <Text style={styles.tagText}>{item} ×</Text>
                    </PressableScale>
                  ))}
                </View>
              ) : null}

              <View style={styles.quickRow}>
                {INTEREST_SUGGESTIONS.map((item) => {
                  const active = interests.includes(item);
                  return (
                    <PressableScale
                      key={item}
                      haptic={false}
                      style={[
                        styles.quickChip,
                        active && { borderColor: accent, backgroundColor: accent + "22" },
                      ]}
                      onPress={() => toggleSuggestion(item)}
                    >
                      <Text style={[styles.quickText, active && { color: "#18234B" }]}>{item}</Text>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>What matters to you?</Text>
              {(
                [
                  ["group", "Travelling with", "Family, friends, solo…"],
                  ["food", "Food preferences", "Vegetarian, Jain, local dishes…"],
                  ["accessibility", "Getting around", "Short walks, step-free access…"],
                  ["mustVisit", "Must visit", "Places you want to include"],
                  ["avoid", "Avoid", "Crowds, steep climbs…"],
                ] as const
              ).map(([key, label, placeholder]) => (
                <View key={key} style={{ marginTop: 10 }}>
                  <Field label={label} flex={1}>
                    <TextInput
                      accessibilityLabel={label}
                      style={styles.input}
                      placeholder={placeholder}
                      maxLength={key === "group" ? 80 : key === "avoid" || key === "mustVisit" ? 300 : 160}
                      value={needs[key] ?? ""}
                      onChangeText={(v) => setNeeds({ ...needs, [key]: v || undefined })}
                    />
                  </Field>
                </View>
              ))}
            </View>
          </>
        )}
        {step === 2 && (
          <>
            <View style={styles.card}>
              <Text style={styles.section}>
                {origin} → {destination}
              </Text>
              <Text style={styles.preferenceHint}>
                {startDate} {needs.arrival} – {endDate} {needs.departure} · {days} days
              </Text>
              <Text style={styles.preferenceHint}>
                {travelersNum} travelling · {price(budgetNum)} total · {price(budgetNum / travelersNum)} each
              </Text>
              <Text style={styles.preferenceHint}>
                {pace} pace · {stayType} stay · {transportMode} transport
              </Text>
              {[...interests, interestDraft, needs.group, needs.food, needs.accessibility].some(Boolean) && (
                <Text style={styles.preferenceHint}>
                  {[...interests, interestDraft, needs.group, needs.food, needs.accessibility]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              )}
              {!!needs.mustVisit && <Text style={styles.preferenceHint}>Must visit · {needs.mustVisit}</Text>}
              {!!needs.avoid && <Text style={styles.preferenceHint}>Avoid · {needs.avoid}</Text>}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.actions}>
        <PressableScale
          haptic={false}
          style={styles.backBtn}
          onPress={() =>
            step > 0
              ? setStep(step - 1)
              : router.canGoBack()
                ? router.back()
                : router.replace("/state-selector")
          }
        >
          <Text style={styles.backText}>Back</Text>
        </PressableScale>
        <PressableScale
          style={[styles.nextBtn, { opacity: proceed ? 1 : 0.45 }]}
          onPress={() => (step < 2 ? setStep(step + 1) : submit())}
          disabled={!proceed}
          accessibilityRole="button"
          accessibilityLabel={nextTitle}
          accessibilityState={{ disabled: !proceed }}
        >
          <Text style={styles.nextText}>{nextTitle}</Text>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8F5EC" },
  content: { width: "100%", maxWidth: 900, alignSelf: "center", padding: 16, gap: 14 },
  routeCard: { backgroundColor: "#FFFDF8" },
  datesCard: { backgroundColor: "#FFFDF8" },
  budgetCard: { backgroundColor: "#FFFDF8" },
  preferenceHint: { color: "#3E4260", fontSize: 14, marginBottom: 12 },
  card: {
    backgroundColor: "#FFFDF8",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EADAB9",
    padding: 16,
  },
  section: {
    color: "#18234B",
    fontSize: 21,
    fontWeight: "800",
    marginBottom: 10,
  },

  row: { flexDirection: "row", gap: 10 },
  field: { marginBottom: 2, minWidth: 0 },
  label: {
    color: "#18234B",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  fieldHint: { color: "#53566B", fontSize: 13, marginTop: 6 },
  errorHint: { color: "#852E22", fontSize: 13, marginTop: 8, fontWeight: "600" },

  input: {
    backgroundColor: "#FFFDF7",
    borderWidth: 1,
    borderColor: "#786D65",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "web" ? 10 : 11,
    color: "#18234B",
    fontSize: 14,
    fontWeight: "600",
    minHeight: 46,
  },

  segmentRow: { flexDirection: "row", gap: 6 },
  segmentWrap: { flexWrap: "wrap" },
  segment: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#786D65",
    backgroundColor: "#F8F5EC",
  },
  segmentWrapItem: { flexGrow: 0, flexBasis: "auto", paddingHorizontal: 12 },
  segmentText: { color: "#18234B", fontSize: 12, fontWeight: "700" },
  segmentTextActive: { color: "#F8F5EC" },

  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#786D65",
    backgroundColor: "#F8F5EC",
  },
  quickText: { color: "#18234B", fontSize: 13, fontWeight: "600" },

  interestInputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  addBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: "center",
  },
  addBtnText: { color: "#F8F5EC", fontWeight: "800", fontSize: 13 },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagText: { color: "#18234B", fontSize: 13, fontWeight: "700" },

  actions: {
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    borderTopWidth: 1,
    borderColor: "#CBB995",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 26,
    backgroundColor: "#EADAB9",
  },
  backText: { color: "#18234B", fontWeight: "700", fontSize: 14 },
  nextBtn: {
    backgroundColor: "#FFC84D",
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 26,
  },
  nextText: { color: "#18234B", fontWeight: "800", fontSize: 15 },
});
