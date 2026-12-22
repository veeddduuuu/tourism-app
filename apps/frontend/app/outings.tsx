import { useAppLanguage } from "../providers/AppLanguageProvider";
import { requestLocationAccess } from "../lib/deviceAccess";
import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Location from "expo-location";
import {
  CloudRain,
  Compass,
  LocateFixed,
  MapPin,
  RefreshCw,
  Route,
  Sparkles,
  Sun,
} from "lucide-react-native";

import JourneyScreen, { Action, QueryFeedback } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import Button from "../components/common/Button";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import OutingCard from "../components/outings/OutingCard";
import { GUIDE as G } from "../constants/colors";
import { FONT_FAMILY, typeStyles } from "../constants/typography";
import SPACING from "../constants/spacing";
import { useApiQuery } from "../hooks/useApiQuery";
import { apiGet } from "../services/http";
import { getCities, getPlaces, getPlacesNear } from "../services/endpoints/places";
import { getFoods } from "../services/endpoints/foods";
import type { CatalogCity, Place } from "../services/contracts";
import { useAppStore } from "../stores/appStore";
import { useSuvidha } from "../stores/suvidhaStore";
import { getPref, setPref } from "../lib/prefs";
import { nearestCity } from "../lib/explore";
import {
  BUDGET_PRESETS,
  buildOutingPlan,
  buildTripDraftFromOuting,
  defaultOutingPreferences,
  deserializeOutingPreferences,
  DURATION_PRESETS,
  findCityRecord,
  formatMinutes,
  MOOD_OPTIONS,
  OUTINGS_PREF_KEY,
  parsePreferencesFromParams,
  RADIUS_OPTIONS,
  resolveRadiusKm,
  serializeOutingPreferences,
  summarizeFoodPairings,
  TRANSPORT_OPTIONS,
  type GeoPoint,
  type OutingOrigin,
  type OutingPreferences,
  type OutingRecommendation,
  type WeatherSummary,
} from "../lib/outings";

interface ForecastResponse {
  source: string;
  fetchedAt: string;
  cached: boolean;
  days: {
    date: string;
    highC: number | null;
    lowC: number | null;
    rainChance: number | null;
    cloudCover: number | null;
    level: string;
    title: string;
    advice: string;
  }[];
}

const START_TIME_SLOTS: { label: string; hour: number }[] = [
  { label: "Morning (10 AM)", hour: 10 },
  { label: "Afternoon (2 PM)", hour: 14 },
  { label: "Evening (5 PM)", hour: 17 },
  { label: "Late (9 PM)", hour: 21 },
];

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function OutingsScreen() {
  const { t } = useAppLanguage();
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const suvidha = useSuvidha();
  const setDestinationState = useAppStore((s) => s.setDestinationState);
  const setPlannerDraft = useAppStore((s) => s.setPlannerDraft);

  const rawParams = useLocalSearchParams<Record<string, string | string[]>>();
  const stateParam = (Array.isArray(rawParams.state) ? rawParams.state[0] : rawParams.state)?.trim();
  const cityParam = (Array.isArray(rawParams.city) ? rawParams.city[0] : rawParams.city)?.trim();
  const hasExplicitParams = Object.keys(rawParams).some((k) =>
    ["city", "state", "duration", "budget", "mood", "transport", "radius", "rain", "minutes", "hour", "weekday"].includes(k),
  );

  const [prefs, setPrefs] = useState<OutingPreferences>(() =>
    parsePreferencesFromParams(rawParams, defaultOutingPreferences()),
  );
  const [prefsLoaded, setPrefsLoaded] = useState(hasExplicitParams);
  const [cityQuery, setCityQuery] = useState(prefs.originCity);
  const [budgetDraft, setBudgetDraft] = useState(prefs.budgetInr === null ? "" : String(prefs.budgetInr));
  const [customMinDraft, setCustomMinDraft] = useState(String(prefs.customMinutes));
  const [customOrigin, setCustomOrigin] = useState<{ label: string; point: GeoPoint; source: OutingOrigin["source"] } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(true);

  // Load saved outing preferences on mount unless URL params explicitly overrode them
  useEffect(() => {
    if (hasExplicitParams) return;
    let active = true;
    void getPref(OUTINGS_PREF_KEY).then((raw) => {
      if (!active) return;
      if (raw) {
        const restored = deserializeOutingPreferences(raw, defaultOutingPreferences());
        setPrefs(restored);
        setCityQuery(restored.originCity);
        setBudgetDraft(restored.budgetInr === null ? "" : String(restored.budgetInr));
        setCustomMinDraft(String(restored.customMinutes));
      }
      setPrefsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [hasExplicitParams]);

  // Persist outing preferences so they carry across sessions and into discovery
  useEffect(() => {
    if (!prefsLoaded) return;
    void setPref(OUTINGS_PREF_KEY, serializeOutingPreferences(prefs));
  }, [prefs, prefsLoaded]);

  const citiesQuery = useApiQuery((signal) => getCities(undefined, signal));
  const cities = useMemo(() => citiesQuery.data ?? [], [citiesQuery.data]);
  useEffect(() => {
    if (!stateParam || cityParam || !cities.length) return;
    const match = cities.find((c) => c.stateName?.toLowerCase() === stateParam.toLowerCase());
    if (match) {
      setPrefs((prev) => (prev.originCity === match.name ? prev : { ...prev, originCity: match.name }));
      setCityQuery(match.name);
    }
  }, [stateParam, cityParam, cities]);
  const selectedCity: CatalogCity | undefined = useMemo(
    () => findCityRecord(cities, prefs.originCity),
    [cities, prefs.originCity],
  );

  const cityMatches = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return cities.slice(0, 6);
    return cities
      .filter((c) => `${c.name} ${c.stateName ?? ""}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [cities, cityQuery]);

  const origin: OutingOrigin = useMemo(() => {
    if (customOrigin) {
      return {
        cityName: selectedCity?.name ?? prefs.originCity,
        stateName: selectedCity?.stateName ?? null,
        label: customOrigin.label,
        point: customOrigin.point,
        source: customOrigin.source,
      };
    }
    const lat = selectedCity?.lat ? Number(selectedCity.lat) : null;
    const lng = selectedCity?.lng ? Number(selectedCity.lng) : null;
    return {
      cityName: selectedCity?.name ?? prefs.originCity,
      stateName: selectedCity?.stateName ?? null,
      label: `${selectedCity?.name ?? prefs.originCity} centre`,
      point: lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
      source: "city_center",
    };
  }, [customOrigin, selectedCity, prefs.originCity]);

  const searchRadiusKm = resolveRadiusKm(prefs.radius, prefs.transport);

  // Fetch real catalog places for the city (and nearby places for day-away / shifted start locations)
  const placesQuery = useApiQuery(
    async (signal) => {
      const cityName = selectedCity?.name ?? prefs.originCity;
      const cityRes = await getPlaces({ city: cityName, limit: 50 }, signal);
      const byId = new Map<string, Place>();
      for (const p of cityRes.items) byId.set(p.id, p);

      if (origin.point && (prefs.radius === "day_away" || prefs.radius === "one_hour" || customOrigin)) {
        try {
          const nearby = await getPlacesNear(
            origin.point.lat,
            origin.point.lng,
            { radiusKm: Math.min(100, Math.max(10, searchRadiusKm)), limit: 30 },
            signal,
          );
          const missingIds = nearby.map((n) => n.id).filter((id) => !byId.has(id)).slice(0, 20);
          if (missingIds.length > 0) {
            const extra = await getPlaces({ ids: missingIds.join(","), limit: 20 }, signal);
            for (const p of extra.items) byId.set(p.id, p);
          }
        } catch {
          // Nearby expansion is optional; city places still power the outing plan
        }
      }
      return Array.from(byId.values());
    },
    [selectedCity?.id, prefs.originCity, origin.point?.lat, origin.point?.lng, searchRadiusKm],
  );

  // Live weather forecast for the origin coordinates (Open-Meteo via existing /weather endpoint)
  const weatherQuery = useApiQuery(
    (signal) =>
      origin.point
        ? apiGet<ForecastResponse>("/weather", { lat: origin.point.lat, lng: origin.point.lng }, { signal, timeoutMs: 12000 })
        : Promise.resolve(null),
    [origin.point?.lat, origin.point?.lng],
  );

  const weatherSummary: WeatherSummary | null = useMemo(() => {
    const todayForecast = weatherQuery.data?.days?.[0];
    if (!todayForecast || !weatherQuery.data) return null;
    return {
      rainChance: todayForecast.rainChance,
      level: todayForecast.level,
      title: todayForecast.title,
      advice: todayForecast.advice,
      fetchedAt: weatherQuery.data.fetchedAt,
      source: weatherQuery.data.source,
    };
  }, [weatherQuery.data]);

  // Optional regional food pairings when mood involves food
  const foodsQuery = useApiQuery(
    (signal) =>
      origin.stateName && (prefs.mood === "food" || prefs.mood === "date" || prefs.mood === "surprise")
        ? getFoods({ state: origin.stateName, limit: 6 }, signal).then((r) => r.items)
        : Promise.resolve([]),
    [origin.stateName, prefs.mood],
  );

  const allPlaces = useMemo(() => placesQuery.data ?? [], [placesQuery.data]);
  const plan = useMemo(
    () =>
      buildOutingPlan({
        places: allPlaces,
        origin,
        prefs,
        weather: weatherSummary,
      }),
    [allPlaces, origin, prefs, weatherSummary],
  );

  const foodPairings = useMemo(
    () => summarizeFoodPairings(foodsQuery.data ?? [], prefs.mood),
    [foodsQuery.data, prefs.mood],
  );

  // Alternate start locations from real catalog coordinates within the city (lets users shift start point easily)
  const startLocationOptions = useMemo(() => {
    return allPlaces
      .filter((p) => p.lat !== null && p.lng !== null)
      .slice(0, 4);
  }, [allPlaces]);

  async function locateOrigin() {
    setGpsBusy(true);
    setGpsStatus(null);
    try {
      const perm = await requestLocationAccess();
      if (!perm.granted) {
        setGpsStatus("Location access is off. Pick a city or starting landmark above.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const matched = nearestCity(cities, point);
      if (matched) {
        setPrefs((prev) => ({ ...prev, originCity: matched.name }));
        setCityQuery(matched.name);
        setCustomOrigin({ label: `My location (${matched.name})`, point, source: "gps" });
        setGpsStatus(`Using your current location near ${matched.name}.`);
      } else {
        setCustomOrigin({ label: "My current location", point, source: "gps" });
        setGpsStatus("Using your coordinates. Closest catalog city is beyond 35 km.");
      }
    } catch {
      setGpsStatus("Could not read your location. Choose a city or landmark instead.");
    } finally {
      setGpsBusy(false);
    }
  }

  function handleSelectCity(city: CatalogCity) {
    setPrefs((prev) => ({ ...prev, originCity: city.name }));
    setCityQuery(city.name);
    setCustomOrigin(null);
    setGpsStatus(null);
  }

  function handlePlanTrip(item?: OutingRecommendation) {
    const draft = buildTripDraftFromOuting({
      origin,
      prefs,
      selectedPlace: item?.place ?? plan.feasible[0]?.place ?? plan.partialEvidence[0]?.place ?? null,
    });
    const state = item?.place.stateName ?? origin.stateName;
    if (state) setDestinationState(state);
    setPlannerDraft(draft);
    router.push({
      pathname: "/trip-preferences",
      params: {
        resume: "1",
        draft: "1",
        city: item?.place.cityName ?? origin.cityName,
        pace: draft.pace,
      },
    });
  }

  const controlsPanel = (
    <View style={[styles.panel, wide && styles.controlsWide]}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("screenOriginStartingPoint")}</Text>
        <Text style={styles.helperText}>
          Active start: {origin.label}
          {origin.stateName ? ` · ${origin.stateName}` : ""}
        </Text>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          value={cityQuery}
          onChangeText={(text) => {
            setCityQuery(text);
            const exact = findCityRecord(cities, text);
            if (exact) {
              setPrefs((prev) => ({ ...prev, originCity: exact.name }));
              setCustomOrigin(null);
            }
          }}
          placeholder={t("screenSearchACatalogCityEGPune")}
          accessibilityLabel={t("screenOriginCity")}
          style={styles.textInput}
        />
      </View>

      {cities.length > 0 && (
        <View style={styles.moodWrap} accessibilityLabel={t("screenCitySuggestions")}>
          {cityMatches.map((city) => (
            <Chip
              key={city.id}
              label={city.name}
              selected={origin.cityName.toLowerCase() === city.name.toLowerCase()}
              onPress={() => handleSelectCity(city)}
            />
          ))}
        </View>
      )}

      {/* Shift start location within city or via GPS */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>{t("screenChangeStartLocation")}</Text>
        <View style={styles.moodWrap}>
          <Chip
            label={`${origin.cityName} centre`}
            selected={!customOrigin}
            onPress={() => {
              setCustomOrigin(null);
              setGpsStatus(null);
            }}
          />
          {startLocationOptions.map((place) => (
            <Chip
              key={place.id}
              label={`Near ${place.name}`}
              selected={customOrigin?.label === `Near ${place.name}`}
              onPress={() => {
                if (place.lat !== null && place.lng !== null) {
                  setCustomOrigin({
                    label: `Near ${place.name}`,
                    point: { lat: place.lat, lng: place.lng },
                    source: "landmark",
                  });
                  setGpsStatus(null);
                }
              }}
            />
          ))}
        </View>
        <View style={styles.inlineActionRow}>
          <Button
            title={gpsBusy ? t("screenLocating") : t("screenUseMyLocation")}
            variant="secondary"
            disabled={gpsBusy}
            icon={<LocateFixed size={16} color={G.action} />}
            onPress={() => void locateOrigin()}
          />
        </View>
        {!!gpsStatus && (
          <Text accessibilityLiveRegion="polite" style={styles.statusNote}>
            {gpsStatus}
          </Text>
        )}
      </View>

      {/* Duration */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>Time available ({formatMinutes(plan.durationMinutes)})</Text>
        <View style={styles.moodWrap}>
          {DURATION_PRESETS.map((opt) => (
            <Chip
              key={opt.key}
              label={opt.label}
              selected={prefs.durationPreset === opt.key}
              onPress={() => setPrefs((prev) => ({ ...prev, durationPreset: opt.key }))}
            />
          ))}
        </View>
        {prefs.durationPreset === "custom" && (
          <View style={styles.customFieldRow}>
            <Text style={styles.helperText}>{t("screenCustomMinutes302880")}</Text>
            <TextInput
              value={customMinDraft}
              keyboardType="numeric"
              accessibilityLabel={t("screenCustomDurationInMinutes")}
              onChangeText={(text) => {
                setCustomMinDraft(text);
                const parsed = Number(text);
                if (Number.isFinite(parsed) && parsed >= 30) {
                  setPrefs((prev) => ({ ...prev, customMinutes: Math.min(2880, Math.round(parsed)) }));
                }
              }}
              style={styles.smallInput}
            />
          </View>
        )}
      </View>

      {/* Start time slot (for testing open vs closed hours) */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>{t("screenDepartureTime")}</Text>
        <View style={styles.moodWrap}>
          {START_TIME_SLOTS.map((slot) => (
            <Chip
              key={slot.hour}
              label={slot.label}
              selected={prefs.startHour === slot.hour}
              onPress={() => setPrefs((prev) => ({ ...prev, startHour: slot.hour }))}
            />
          ))}
        </View>
      </View>

      {/* Transport */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>{t("screenTransport")}</Text>
        <View style={styles.moodWrap}>
          {TRANSPORT_OPTIONS.map((opt) => (
            <Chip
              key={opt.key}
              label={opt.label}
              selected={prefs.transport === opt.key}
              onPress={() => setPrefs((prev) => ({ ...prev, transport: opt.key }))}
            />
          ))}
        </View>
      </View>

      {/* Distance / Radius */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>Distance filter (up to {plan.radiusKm} km)</Text>
        <View style={styles.moodWrap}>
          {RADIUS_OPTIONS.map((opt) => (
            <Chip
              key={opt.key}
              label={opt.label}
              selected={prefs.radius === opt.key}
              onPress={() => setPrefs((prev) => ({ ...prev, radius: opt.key }))}
            />
          ))}
        </View>
      </View>

      {/* Budget */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>
          Budget {prefs.budgetInr === null ? t("screenNoLimit") : `(₹${prefs.budgetInr.toLocaleString("en-IN")})`}
        </Text>
        <View style={styles.moodWrap}>
          {BUDGET_PRESETS.map((opt) => (
            <Chip
              key={opt.label}
              label={opt.label}
              selected={prefs.budgetInr === opt.value}
              onPress={() => {
                setPrefs((prev) => ({ ...prev, budgetInr: opt.value }));
                setBudgetDraft(opt.value === null ? "" : String(opt.value));
              }}
            />
          ))}
        </View>
        <View style={styles.customFieldRow}>
          <Text style={styles.helperText}>{t("screenCustomBudget")}</Text>
          <TextInput
            value={budgetDraft}
            keyboardType="numeric"
            placeholder={t("screenAny")}
            accessibilityLabel={t("screenCustomBudgetInRupees")}
            onChangeText={(text) => {
              setBudgetDraft(text);
              if (text.trim() === "") {
                setPrefs((prev) => ({ ...prev, budgetInr: null }));
                return;
              }
              const num = Number(text.replace(/[^0-9]/g, ""));
              if (Number.isFinite(num)) {
                setPrefs((prev) => ({ ...prev, budgetInr: num }));
              }
            }}
            style={styles.smallInput}
          />
        </View>
      </View>

      {/* Mood */}
      <View style={styles.subGroup}>
        <Text style={styles.subLabel}>{t("screenMood")}</Text>
        <View style={styles.moodWrap}>
          {MOOD_OPTIONS.map((opt) => (
            <Chip
              key={opt.key}
              label={opt.label}
              selected={prefs.mood === opt.key}
              onPress={() => setPrefs((prev) => ({ ...prev, mood: opt.key }))}
            />
          ))}
        </View>
      </View>

      {/* Weather & Rainy-day filter */}
      <View style={styles.weatherBox}>
        <View style={styles.weatherHeader}>
          {plan.rainActive ? <CloudRain size={18} color={G.action} /> : <Sun size={18} color={G.emphasis} />}
          <Text style={styles.weatherTitle}>
            {weatherSummary
              ? `Today in ${origin.cityName}: ${weatherSummary.title ?? "Forecast loaded"}${
                  weatherSummary.rainChance !== null ? ` · ${weatherSummary.rainChance}% rain` : ""
                }`
              : weatherQuery.loading
                ? t("screenCheckingLocalForecast")
                : t("screenLiveWeatherUnavailableYouCanStillToggle")}
          </Text>
        </View>
        {!!plan.rainReason && <Text style={styles.helperText}>{plan.rainReason}</Text>}
        <View style={styles.inlineActionRow}>
          <Chip
            label={prefs.rainMode ? t("screenRainyWeatherFilterOnIndoor") : t("screenRainyWeatherFilterOff")}
            selected={prefs.rainMode}
            onPress={() => setPrefs((prev) => ({ ...prev, rainMode: !prev.rainMode }))}
          />
        </View>
      </View>
    </View>
  );

  const resultsPanel = (
    <View style={[styles.resultsCol, wide && styles.resultsWide]}>
      {/* Summary bar */}
      <View style={styles.summaryCard} accessibilityLiveRegion="polite">
        <View style={styles.summaryTop}>
          <Text style={styles.summaryTitle}>
            {origin.cityName} · {formatMinutes(plan.durationMinutes)} ·{" "}
            {prefs.budgetInr === null ? t("screenAnyBudget") : `₹${prefs.budgetInr.toLocaleString("en-IN")}`}
          </Text>
          <Text style={styles.helperText}>
            {plan.feasible.length} verified feasible · {plan.partialEvidence.length} with unverified hours/fee ·{" "}
            {plan.closedAlternatives.length + plan.weatherAlternatives.length + plan.overBudgetOrFar.length} alternatives
          </Text>
        </View>

        {/* Carry preferences into discovery & trip handoff */}
        <View style={styles.handoffRow}>
          <Button
            title={t("screenPlanFullTrip")}
            variant="primary"
            icon={<Route size={16} color={G.inverse} />}
            onPress={() => handlePlanTrip()}
          />
          <Action
            title={`Place Hub · ${origin.cityName}`}
            onPress={() => router.push({ pathname: "/place-hub", params: { city: origin.cityName } })}
          />
          <Action
            title={t("screenSearchWithMood")}
            onPress={() =>
              router.push({
                pathname: "/search",
                params: { q: `${origin.cityName} ${prefs.mood === "surprise" ? "" : prefs.mood}`.trim() },
              })
            }
          />
          {!!origin.stateName && (
            <Action
              title={t("screenLocalFood")}
              onPress={() => router.push({ pathname: "/food", params: { state: origin.stateName! } })}
            />
          )}
        </View>
      </View>

      <QueryFeedback
        loading={citiesQuery.loading || placesQuery.loading}
        error={citiesQuery.error ?? placesQuery.error}
        retry={() => {
          citiesQuery.refetch();
          placesQuery.refetch();
        }}
      />

      {/* No match recovery state */}
      {!placesQuery.loading && !placesQuery.error && plan.feasible.length === 0 && plan.partialEvidence.length === 0 && (
        <View style={styles.emptyCard} accessibilityLiveRegion="polite">
          <Sparkles size={22} color={G.emphasis} />
          <Text style={styles.sectionTitle}>{t("screenNoVerifiedMatchForTheseConstraints")}</Text>
          {plan.recoveryHints.map((hint, i) => (
            <Text key={i} style={styles.bodyText}>
              {hint}
            </Text>
          ))}
          <View style={styles.handoffRow}>
            {prefs.mood !== "surprise" && (
              <Action
                title={t("screenTrySurpriseMe")}
                onPress={() => setPrefs((prev) => ({ ...prev, mood: "surprise" }))}
              />
            )}
            {prefs.rainMode && (
              <Action
                title={t("screenTurnOffRainFilter")}
                onPress={() => setPrefs((prev) => ({ ...prev, rainMode: false }))}
              />
            )}
            {prefs.radius !== "day_away" && (
              <Action
                title={t("screenWidenToDayAway")}
                onPress={() => setPrefs((prev) => ({ ...prev, radius: "day_away" }))}
              />
            )}
            {prefs.budgetInr !== null && (
              <Action
                title={t("screenRemoveBudgetLimit")}
                onPress={() => {
                  setPrefs((prev) => ({ ...prev, budgetInr: null }));
                  setBudgetDraft("");
                }}
              />
            )}
          </View>
        </View>
      )}

      {/* Feasible outings */}
      {plan.feasible.length > 0 && (
        <View style={styles.resultGroup}>
          <Text style={styles.sectionTitle}>{t("screenPracticalOutingsRightNow")}</Text>
          <Text style={styles.helperText}>
            {t("screenVerifiedOpenForYourSlotIncludesOutbound")}</Text>
          {plan.feasible.map((item) => (
            <OutingCard key={item.place.id} item={item} onPlanTrip={handlePlanTrip} />
          ))}
        </View>
      )}

      {/* Partial evidence outings (missing hours or missing price — honest disclosure!) */}
      {plan.partialEvidence.length > 0 && (
        <View style={styles.resultGroup}>
          <Text style={styles.sectionTitle}>{t("screenPossibleOutingsConfirmUnverifiedDetails")}</Text>
          <Text style={styles.helperText}>
            {t("screenFitsYourDistanceAndMoodButOpening")}</Text>
          {plan.partialEvidence.map((item) => (
            <OutingCard key={item.place.id} item={item} onPlanTrip={handlePlanTrip} />
          ))}
        </View>
      )}

      {/* Optional food pairings */}
      {foodPairings.length > 0 && (
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Regional dishes to pair in {origin.stateName}</Text>
          <View style={styles.handoffRow}>
            {foodPairings.map((dish) => (
              <Action
                key={dish.id}
                title={dish.name}
                onPress={() => router.push({ pathname: "/food/[id]", params: { id: dish.id } })}
              />
            ))}
          </View>
        </View>
      )}

      {/* Practical alternatives: closed, rain-exposed, or over budget/far */}
      {(plan.closedAlternatives.length > 0 ||
        plan.weatherAlternatives.length > 0 ||
        plan.overBudgetOrFar.length > 0) && (
        <View style={styles.resultGroup}>
          <View style={styles.altHeaderRow}>
            <Text style={styles.sectionTitle}>{t("screenAlternativesExcludedStops")}</Text>
            <Action
              title={showAlternatives ? t("screenHide") : t("screenShow")}
              onPress={() => setShowAlternatives((v) => !v)}
            />
          </View>

          {showAlternatives && (
            <>
              {plan.closedAlternatives.length > 0 && (
                <View style={styles.resultGroup}>
                  <Text style={styles.subLabel}>
                    Closed at your selected time ({plan.closedAlternatives.length})
                  </Text>
                  {plan.closedAlternatives.slice(0, 4).map((item) => (
                    <OutingCard key={item.place.id} item={item} onPlanTrip={handlePlanTrip} compact />
                  ))}
                </View>
              )}

              {plan.weatherAlternatives.length > 0 && (
                <View style={styles.resultGroup}>
                  <Text style={styles.subLabel}>
                    Outdoor stops held back for rain ({plan.weatherAlternatives.length})
                  </Text>
                  {plan.weatherAlternatives.slice(0, 4).map((item) => (
                    <OutingCard key={item.place.id} item={item} onPlanTrip={handlePlanTrip} compact />
                  ))}
                </View>
              )}

              {plan.overBudgetOrFar.length > 0 && (
                <View style={styles.resultGroup}>
                  <Text style={styles.subLabel}>
                    Beyond current time, distance, or budget ({plan.overBudgetOrFar.length})
                  </Text>
                  {plan.overBudgetOrFar.slice(0, 4).map((item) => (
                    <OutingCard key={item.place.id} item={item} onPlanTrip={handlePlanTrip} compact />
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      )}
    </View>
  );

  return (
    <JourneyScreen
      light
      parent="/(tabs)/explore"
      title={t("screenShortOutings")}
      intro={t("screenPickYourTimeMoodTransportAndBudget")}
    >
      <View style={[styles.layout, wide && styles.layoutWide, suvidha.largeText && styles.largeGap]}>
        {controlsPanel}
        {resultsPanel}
      </View>

      <View style={styles.footerRow}>
        <Action
          title={t("screenResetOutingFilters")}
          icon={<RefreshCw size={15} color={G.action} />}
          onPress={() => {
            const fresh = defaultOutingPreferences();
            setPrefs(fresh);
            setCityQuery(fresh.originCity);
            setBudgetDraft(fresh.budgetInr === null ? "" : String(fresh.budgetInr));
            setCustomMinDraft(String(fresh.customMinutes));
            setCustomOrigin(null);
            setGpsStatus(null);
          }}
        />
        <Action
          title={t("screenOpenMap")}
          icon={<Compass size={15} color={G.action} />}
          onPress={() => router.push("/map")}
        />
        <Action
          title={t("screenCheckWeather")}
          icon={<MapPin size={15} color={G.action} />}
          onPress={() => router.push("/weather")}
        />
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  layout: {
    gap: SPACING.lg,
  },
  layoutWide: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  largeGap: {
    gap: SPACING.xl,
  },
  controlsWide: {
    width: 340,
    flexShrink: 0,
  },
  resultsCol: {
    gap: SPACING.lg,
  },
  resultsWide: {
    flex: 1,
  },
  panel: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 14,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    ...typeStyles.section,
    color: G.text,
  },
  subGroup: {
    gap: 8,
  },
  subLabel: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  helperText: {
    ...typeStyles.secondary,
    color: G.secondary,
  },
  bodyText: {
    ...typeStyles.body,
    color: G.text,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
  },
  customFieldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  smallInput: {
    width: 110,
    fontSize: 15,
  },
  chipRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  moodWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.edge,
    justifyContent: "center",
    alignItems: "center",
  },
  chipSelected: {
    backgroundColor: G.action,
    borderColor: G.action,
  },
  chipText: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 14,
    color: G.text,
  },
  chipTextSelected: {
    color: G.inverse,
  },
  inlineActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  statusNote: {
    ...typeStyles.secondary,
    color: G.emphasis,
  },
  weatherBox: {
    backgroundColor: G.subtle,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  weatherHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  weatherTitle: {
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: 14,
    color: G.text,
    flex: 1,
  },
  summaryCard: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.md,
    gap: 12,
  },
  summaryTop: {
    gap: 4,
  },
  summaryTitle: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 22,
    lineHeight: 28,
    color: G.text,
  },
  handoffRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  emptyCard: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    padding: SPACING.lg,
    gap: 10,
  },
  resultGroup: {
    gap: 12,
  },
  altHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  footerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingTop: SPACING.sm,
  },
});
