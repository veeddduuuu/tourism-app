import React, { useEffect, useMemo, useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";

import PressableScale from "../components/common/PressableScale";
import PlannerBanner from "../components/home/PlannerBanner";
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

function Segmented<T extends string>({
  options,
  value,
  onChange,
  accent,
  wrap,
}: SegmentProps<T>) {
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
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
              {opt.label}
            </Text>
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
    (signal) =>
      destinationState ? getCities(destinationState, signal) : Promise.resolve([]),
    [destinationState]
  );
  const focusCities = useMemo(() => {
    const fromCatalog = (catalogCities ?? [])
      .filter((c) => c.placeCount > 0)
      .map((c) => c.name);
    if (fromCatalog.length) return fromCatalog;
    return citiesError || catalogCities ? citiesForState(destinationState) : [];
  }, [catalogCities, citiesError, destinationState]);

  const today = useMemo(() => new Date(), []);
  const defaultStart = useMemo(() => defaultTripStart(today, targetMonth), [today, targetMonth]);
  const [destination, setDestination] = useState(
    previous?.destination ?? (params.city && destinationState ? `${params.city}, ${destinationState}` : place),
  );
  const [origin, setOrigin] = useState(previous?.origin ?? "Delhi");
  const [startDate, setStartDate] = useState(previous?.startDate ?? toISODate(defaultStart));
  const [endDate, setEndDate] = useState(previous?.endDate ?? toISODate(addDays(defaultStart, 3)));
  const [budget, setBudget] = useState(String(previous?.budget ?? 40000));
  const [travelers, setTravelers] = useState(String(previous?.travelers ?? 2));
  const [pace, setPace] = useState<TripPrefs["pace"]>(previous?.pace ?? ((params.pace === "relaxed" || suvidha.relaxedPace) ? "relaxed" : "moderate"));
  const [stayType, setStayType] = useState<NonNullable<TripPrefs["stayType"]>>(previous?.stayType ?? "budget");
  const [transportMode, setTransportMode] =
    useState<TripPrefs["transportMode"]>(previous?.transportMode ?? "any");
  const [interests, setInterests] = useState<string[]>(previous?.interests ?? []);
  const [interestDraft, setInterestDraft] = useState("");

  const budgetNum = Number(budget.replace(/,/g, ""));
  const travelersNum = Number(travelers);
  const datesOk =
    isValidISODate(startDate) &&
    isValidISODate(endDate) &&
    endDate >= startDate;

  const canSubmit =
    destination.trim().length > 0 &&
    origin.trim().length > 0 &&
    datesOk &&
    Number.isFinite(budgetNum) &&
    budgetNum > 0 &&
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
    setInterests((prev) =>
      prev.includes(key) ? prev.filter((i) => i !== key) : [...prev, key]
    );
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
      interests,
      stayType,
      transportMode,
    });
    setSavedPlan(null);
    router.replace("/itinerary" as any);
  };

  const webDateProps =
    Platform.OS === "web"
      ? ({ type: "date" } as Record<string, string>)
      : {};

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <PlannerBanner
            step="Step 2 of 2 · Trip details"
            title={destinationState ? `Plan your trip to ${destinationState}` : "Make the trip yours"}
            detail="Set your route, dates, and budget. Aaroh uses these details to build your day-by-day itinerary."
          />
          <View style={[styles.card, styles.routeCard]}>
            <Text accessibilityRole="header" style={styles.section}>Your route</Text>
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

          <View style={[styles.card, styles.datesCard]}><Text accessibilityRole="header" style={styles.section}>Travel dates</Text>
            <View style={styles.row}>
              <Field label="Start date" flex={1} hint="YYYY-MM-DD">
                <TextInput
                  style={styles.input}
                  value={startDate}
                  onChangeText={setStartDate}
                  accessibilityLabel="Start date"
                  placeholder="2026-09-10"
                  placeholderTextColor="#53566B"
                  {...webDateProps}
                />
              </Field>
              <Field label="End date" flex={1} hint="YYYY-MM-DD">
                <TextInput
                  style={styles.input}
                  value={endDate}
                  onChangeText={setEndDate}
                  accessibilityLabel="End date"
                  placeholder="2026-09-14"
                  placeholderTextColor="#53566B"
                  {...webDateProps}
                />
              </Field>
            </View>
            {!datesOk ? (
              <Text style={styles.errorHint}>Enter real dates; end date must be on or after start date</Text>
            ) : null}
          </View>

          <View style={[styles.card, styles.budgetCard]}><Text accessibilityRole="header" style={styles.section}>Budget and travelers</Text>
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

          {!Number.isFinite(budgetNum) || budgetNum <= 0 ? <Text accessibilityLiveRegion="polite" style={styles.errorHint}>Enter a budget greater than zero.</Text> : null}
          {!Number.isSafeInteger(travelersNum) || travelersNum < 1 ? <Text accessibilityLiveRegion="polite" style={styles.errorHint}>Travelers must be a whole number of at least 1.</Text> : null}
          <View style={styles.card}><Text accessibilityRole="header" style={styles.section}>Travel preferences</Text><Text style={styles.preferenceHint}>Keep the defaults or tailor your pace, stay, and interests.</Text>

            <Text style={styles.label}>Pace</Text>
            <Segmented options={PACE_OPTIONS} value={pace} onChange={setPace} accent={accent} />
            {!previous && suvidha.relaxedPace && pace === "relaxed" && (
              <Text style={styles.fieldHint}>Suvidha relaxed pace is your default. You can change it below.</Text>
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
        </ScrollView>

        <View style={styles.actions}>
          <PressableScale haptic={false} style={styles.backBtn} onPress={() => router.canGoBack() ? router.back() : router.replace("/state-selector")}>
            <Text style={styles.backText}>Back</Text>
          </PressableScale>
          <PressableScale
            style={[styles.nextBtn, { opacity: canSubmit ? 1 : 0.45 }]}
            onPress={submit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityLabel="Plan My Trip"
            accessibilityState={{ disabled: !canSubmit }}
          >
            <Text style={styles.nextText}>Plan My Trip ✨</Text>
          </PressableScale>
        </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFF3DC" },
  content: { width: "100%", maxWidth: 900, alignSelf: "center", padding: 16, gap: 14 },
  routeCard: { backgroundColor: "#F6AE9A" },
  datesCard: { backgroundColor: "#B9DDD1" },
  budgetCard: { backgroundColor: "#FFE4A9" },
  preferenceHint: { color: "#3E4260", fontSize: 14, marginBottom: 12 },
  card: {
    backgroundColor: "#FFF8EA",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EADAB9",
    padding: 16,
  },
  section: {
    color: "#18234B",
    fontSize: 21, fontWeight: "800",
    marginBottom: 10,
  },

  row: { flexDirection: "row", gap: 10 },
  field: { marginBottom: 2, minWidth: 0 },
  label: {
    color: "#18234B",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  fieldHint: { color: "#53566B", fontSize: 10, marginTop: 4 },
  errorHint: { color: "#852E22", fontSize: 11, marginTop: 8, fontWeight: "600" },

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
    backgroundColor: "#FFF3DC",
  },
  segmentWrapItem: { flexGrow: 0, flexBasis: "auto", paddingHorizontal: 12 },
  segmentText: { color: "#18234B", fontSize: 12, fontWeight: "700" },
  segmentTextActive: { color: "#FFF3DC" },

  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  quickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#786D65",
    backgroundColor: "#FFF3DC",
  },
  quickText: { color: "#18234B", fontSize: 11, fontWeight: "600" },

  interestInputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  addBtn: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: "center",
  },
  addBtnText: { color: "#FFF3DC", fontWeight: "800", fontSize: 13 },

  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagText: { color: "#18234B", fontSize: 11, fontWeight: "700" },

  actions: { width: "100%", maxWidth: 900, alignSelf: "center", borderTopWidth: 1, borderColor: "#CBB995",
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
  nextBtn: { backgroundColor: "#FFC84D", flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 26 },
  nextText: { color: "#18234B", fontWeight: "800", fontSize: 15 },
});
