import { useAppLanguage } from "../providers/AppLanguageProvider";
import { requestLocationAccess } from "../lib/deviceAccess";
import { Action } from "../components/common/JourneyScreen";
import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  ActivityIndicator,
  Keyboard,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { LocateFixed, X } from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import EssentialsPanel from "../components/listings/EssentialsPanel";
import { ChipGroup, ToggleChip, type ChipOption } from "../components/listings/FilterChips";
import KindTabs from "../components/listings/KindTabs";
import ListingCard from "../components/listings/ListingCard";
import ListingComparison from "../components/listings/ListingComparison";
import ListingsMap from "../components/listings/ListingsMap";
import ResultsHeader from "../components/listings/ResultsHeader";
import StatusPanel, { type StatusPanelProps } from "../components/listings/StatusPanel";
import { currentAgeS, freshnessLabel, providerLabel } from "../components/listings/format";
import COLORS from "../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { useApiQuery } from "../hooks/useApiQuery";
import {
  detectSupportedFilters,
  providerLimitationSummary,
  resolveListingsCenter,
  suggestCities,
  type SearchTarget,
} from "../lib/listingsModel";
import {
  getCities,
  getListings,
  type ApiError,
  type ListingKind,
  type ListingsQuery,
  type ListingsResponse,
} from "../services/endpoints";
import { useAppStore } from "../stores/appStore";

const PAGE_SIZE = 20;
/** Matches the server default for `radiusKm`. */
const DEFAULT_RADIUS_KM = 5;

const RATING_OPTIONS: ChipOption<number | null>[] = [
  { value: null, label: "Any", accessibilityLabel: "Any rating" },
  { value: 3, label: "3+", accessibilityLabel: "3 stars and up" },
  { value: 3.5, label: "3.5+", accessibilityLabel: "3.5 stars and up" },
  { value: 4, label: "4+", accessibilityLabel: "4 stars and up" },
  { value: 4.5, label: "4.5+", accessibilityLabel: "4.5 stars and up" },
];

const PRICE_OPTIONS: ChipOption<number | null>[] = [
  { value: null, label: "Any", accessibilityLabel: "Any price" },
  ...[1, 2, 3, 4].map((level) => ({
    value: level,
    label: "₹".repeat(level),
    accessibilityLabel: `Up to price level ${level} of 4`,
  })),
];

const RADIUS_OPTIONS: ChipOption<number>[] = [2, 5, 10, 25].map((km) => ({
  value: km,
  label: `${km} km`,
  accessibilityLabel: `Within ${km} kilometres`,
}));

type Param = string | string[];
type ViewMode = "list" | "map";

interface Loaded {
  response: ListingsResponse;
  receivedAt: number;
}

interface LocationNote {
  text: string;
  /** Permission was permanently denied; offer the system settings. */
  settings: boolean;
}

function firstParam(value: Param | undefined): string | undefined {
  const v = (Array.isArray(value) ? value[0] : value)?.trim();
  return v ? v : undefined;
}

function targetKey(target: SearchTarget | null): string {
  if (!target) return "";
  return target.mode === "city" ? `city:${target.city.toLowerCase()}` : `near:${target.lat},${target.lng}`;
}

/** ~100 m is plenty for a radius search and keeps exact positions out of URLs and caches. */
const roundCoord = (v: number) => Math.round(v * 1000) / 1000;

// Opened from a deep link there is nothing to go back to; fall back to Tools.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/tools");
}

function errorPanel(error: ApiError, noun: string, retry: () => void): StatusPanelProps {
  // Gate 4: no provider approved yet. Not a failure, so no retry and no error styling.
  if (error.code === "provider_not_configured") {
    return {
      tone: "info",
      title: "Nearby search is unavailable.",
      body: "Try again later.",
    };
  }
  if (error.code === "rate_limited" || error.status === 429) {
    return {
      tone: "info",
      title: "Too many searches in a short time.",
      body: "Please wait a few minutes, then try again.",
      action: { label: "Try again", accessibilityLabel: `Try again to load ${noun}`, onPress: retry },
    };
  }
  const retryAction = { label: "Retry", accessibilityLabel: `Retry loading ${noun}`, onPress: retry };
  if (error.isNetworkError || error.isTimeout) {
    return {
      tone: "error",
      title: "Couldn't reach Aaroh.",
      body: "Check your connection and try again.",
      action: retryAction,
    };
  }
  return {
    tone: "error",
    title: `Couldn't load ${noun}.`,
    body:
      error.code === "upstream_error"
        ? "Nearby search is taking longer than usual. Try again."
        : "Please try again.",
    action: retryAction,
  };
}

export default function ListingsScreen() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ city?: Param; kind?: Param; dish?: Param }>();
  const initialCity = firstParam(params.city) ?? "";
  const dishContext = firstParam(params.dish);
  const { width, fontScale } = useWindowDimensions();
  const wideLayout = width >= 960 && width / fontScale >= 720;

  const destinationState = useAppStore((s) => s.destinationState);
  const activePlan = useAppStore((s) => s.activePlan);

  const [kind, setKind] = useState<ListingKind>(
    firstParam(params.kind) === "restaurants" ? "restaurants" : "hotels",
  );
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [cityInput, setCityInput] = useState(initialCity);
  const [cityHint, setCityHint] = useState(false);
  const [target, setTarget] = useState<SearchTarget | null>(
    initialCity ? { mode: "city", city: initialCity } : null,
  );
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [openNow, setOpenNow] = useState(false);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<{
    radius: number;
    rating: number | null;
    price: number | null;
    allDay: boolean;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<LocationNote | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const noun = kind === "hotels" ? "stays" : "restaurants";
  const applyOpenNow = kind === "restaurants" && openNow;
  const key = targetKey(target);

  const citiesQuery = useApiQuery((signal) => getCities(undefined, signal), []);
  const catalogCities = useMemo(() => citiesQuery.data ?? [], [citiesQuery.data]);

  const result = useApiQuery<Loaded | null>(
    (signal) => {
      if (!target) return Promise.resolve(null);
      const query: ListingsQuery = {
        ...(target.mode === "city" ? { city: target.city } : { lat: target.lat, lng: target.lng }),
        radiusKm,
        openNow: applyOpenNow || undefined,
        minRating: minRating ?? undefined,
        maxPriceLevel: maxPrice ?? undefined,
        page: 1,
        limit: PAGE_SIZE,
      };
      return getListings(kind, query, signal).then((response) => ({
        response,
        receivedAt: Date.now(),
      }));
    },
    [kind, key, radiusKm, applyOpenNow, minRating, maxPrice],
  );

  // Clear comparison picks whenever the kind or search target changes.
  useEffect(() => {
    setComparedIds([]);
  }, [kind, key]);

  // Re-render once a minute so "Updated N min ago" stays true while the screen is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Searching the same place again (e.g. after an error) re-runs the request.
  const search = (next: SearchTarget) => {
    if (targetKey(next) === key) result.refetch();
    else setTarget(next);
  };

  const selectCity = (cityName: string) => {
    Keyboard.dismiss();
    setCityInput(cityName);
    setCityHint(false);
    setLocationNote(null);
    search({ mode: "city", city: cityName });
  };

  const submitCity = () => {
    const city = cityInput.trim();
    if (!city) {
      setCityHint(true);
      return;
    }
    selectCity(city);
  };

  // Permission is asked only here, when the user taps "Use my location".
  const searchNearMe = async () => {
    if (locating) return;
    Keyboard.dismiss();
    setLocating(true);
    setLocationNote(null);
    setCityHint(false);
    try {
      const permission = await requestLocationAccess();
      if (!permission.granted) {
        setLocationNote(
          permission.canAskAgain
            ? { text: "Location wasn't shared. You can search by city instead.", settings: false }
            : {
                text: "Location access is off for this app. Turn it on in Settings, or search by city.",
                settings: Platform.OS !== "web",
              },
        );
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setLocationNote({
          text: "Location services are off on this device. Turn them on, or search by city.",
          settings: false,
        });
        return;
      }
      const last = await Location.getLastKnownPositionAsync({
        maxAge: 5 * 60_000,
        requiredAccuracy: 1_000,
      }).catch(() => null);
      const position =
        last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      search({
        mode: "near",
        lat: roundCoord(position.coords.latitude),
        lng: roundCoord(position.coords.longitude),
      });
    } catch {
      setLocationNote({
        text: "Couldn't get your location. Try again, or search by city.",
        settings: false,
      });
    } finally {
      setLocating(false);
    }
  };

  const nearActive = target?.mode === "near";
  const loadedItems = result.data?.response.data ?? null;
  const supported = useMemo(
    () =>
      detectSupportedFilters(kind, loadedItems, {
        minRating,
        maxPrice,
        openNow: applyOpenNow,
      }),
    [kind, loadedItems, minRating, maxPrice, applyOpenNow],
  );

  const countFilters =
    Number(radiusKm !== DEFAULT_RADIUS_KM) +
    Number(minRating !== null) +
    Number(maxPrice !== null) +
    Number(applyOpenNow);

  const citySuggestions = useMemo(
    () =>
      suggestCities(
        cityInput,
        catalogCities,
        destinationState,
        activePlan?.destination ?? null,
        6,
      ),
    [cityInput, catalogCities, destinationState, activePlan?.destination],
  );

  const center = useMemo(
    () => resolveListingsCenter(target, catalogCities, loadedItems ?? []),
    [target, catalogCities, loadedItems],
  );

  const toggleCompare = (id: string) => {
    setComparedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const comparedListings = useMemo(() => {
    if (!loadedItems) return [];
    return comparedIds
      .map((id) => loadedItems.find((item) => item.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [comparedIds, loadedItems]);

  const tripMatch = useMemo(() => {
    if (!activePlan || target?.mode !== "city") return null;
    if (activePlan.destination.toLowerCase().includes(target.city.toLowerCase())) {
      return activePlan;
    }
    return null;
  }, [activePlan, target]);

  const renderResults = () => {
    if (!target) {
      return (
        <View style={styles.results}>
          <Text style={styles.prompt}>
            Pick a city above, type any town name, or use your location to find {noun}.
          </Text>
          <Text style={styles.reason}>{providerLimitationSummary(null)}</Text>
        </View>
      );
    }
    if (result.loading) {
      return (
        <ActivityIndicator
          color={COLORS.primary}
          style={styles.spinner}
          accessibilityLabel={`Loading ${noun}`}
        />
      );
    }
    if (result.error) {
      return <StatusPanel {...errorPanel(result.error, noun, result.refetch)} />;
    }
    if (!result.data) return null;

    const { response, receivedAt } = result.data;
    const count = response.data.length;
    const countNoun = count === 1 ? noun.slice(0, -1) : noun;
    const where = target.mode === "city" ? `in ${target.city}` : "near you";
    const providerName = providerLabel(response.provider);

    return (
      <View style={styles.results}>
        <ResultsHeader
          countText={`${count} ${countNoun} ${where}`}
          attribution={response.attribution}
          freshness={freshnessLabel(currentAgeS(response, receivedAt, now))}
          stale={response.stale}
        />
        <Text style={styles.reason}>{providerLimitationSummary(response)}</Text>

        {comparedListings.length > 0 ? (
          <ListingComparison
            selected={comparedListings}
            kind={kind}
            providerName={providerName}
            onRemove={(id) => setComparedIds((prev) => prev.filter((item) => item !== id))}
            onClear={() => setComparedIds([])}
          />
        ) : null}

        {count === 0 ? (
          <StatusPanel
            tone="info"
            title={`No ${noun} match these filters.`}
            body="Try a wider distance, fewer filters, or another city."
          />
        ) : wideLayout ? (
          <View style={styles.wideSplit}>
            <View style={styles.wideCol}>
              {response.data.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  kind={kind}
                  providerName={providerName}
                  compared={comparedIds.includes(listing.id)}
                  compareDisabled={comparedIds.length >= 3}
                  onToggleCompare={() => toggleCompare(listing.id)}
                />
              ))}
            </View>
            <View style={styles.wideCol}>
              <ListingsMap
                listings={response.data}
                center={center}
                kind={kind}
                providerName={providerName}
                comparedIds={comparedIds}
                onToggleCompare={toggleCompare}
              />
            </View>
          </View>
        ) : viewMode === "map" ? (
          <ListingsMap
            listings={response.data}
            center={center}
            kind={kind}
            providerName={providerName}
            comparedIds={comparedIds}
            onToggleCompare={toggleCompare}
          />
        ) : (
          response.data.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              kind={kind}
              providerName={providerName}
              compared={comparedIds.includes(listing.id)}
              compareDisabled={comparedIds.length >= 3}
              onToggleCompare={() => toggleCompare(listing.id)}
            />
          ))
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView
        aria-hidden={!!draft}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerBar}>
          <PressableScale
            onPress={goBack}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel={t("back")}
          >
            <Text style={styles.backText}>{t("screenBack")}</Text>
          </PressableScale>
          <Text style={styles.title} accessibilityRole="header">
            {t("screenNearby")}</Text>
        </View>

        <KindTabs value={kind} onChange={setKind} />

        {dishContext ? (
          <View style={styles.contextBanner}>
            <Text style={styles.contextTitle}>Dish context · {dishContext}</Text>
            <Text style={styles.reason}>
              OpenStreetMap does not index individual dish menus. Confirm whether {dishContext} is served locally.
            </Text>
          </View>
        ) : null}

        {tripMatch ? (
          <View style={styles.contextBanner}>
            <Text style={styles.contextTitle}>
              Active trip · {tripMatch.destination} ({tripMatch.start_date} to {tripMatch.end_date})
            </Text>
            <Text style={styles.reason}>
              Checking {kind === "hotels" ? t("screenOvernightBases") : t("screenLocalDining")} near {tripMatch.destination}. Confirm rates and dates with the venue.
            </Text>
          </View>
        ) : null}

        <Text style={styles.section}>{t("screenCity")}</Text>
        <View style={styles.searchRow}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={cityInput}
              onChangeText={(text) => {
                setCityInput(text);
                if (cityHint) setCityHint(false);
              }}
              placeholder={t("screenCityEGJaipur")}
              placeholderTextColor={COLORS.subtitle}
              returnKeyType="search"
              onSubmitEditing={submitCity}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={80}
              accessibilityLabel={t("screenCity")}
              accessibilityHint={`Search ${noun} in this city`}
            />
            {!!cityInput && (
              <PressableScale
                accessibilityLabel={t("screenClearCity")}
                onPress={() => {
                  setCityInput("");
                  setTarget(null);
                  setCityHint(false);
                }}
                style={{ alignItems: "center", justifyContent: "center" }}
              >
                <X color={COLORS.primary} size={20} />
              </PressableScale>
            )}
          </View>
          <PressableScale
            style={styles.searchBtn}
            onPress={submitCity}
            accessibilityRole="button"
            accessibilityLabel={`Search ${kind === "hotels" ? "hotels" : "restaurants"} by city`}
          >
            <Text style={styles.searchBtnText}>{t("screenSearch")}</Text>
          </PressableScale>
        </View>
        {cityHint ? (
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {t("screenEnterACityToSearch")}</Text>
        ) : null}

        {citySuggestions.length > 0 ? (
          <View style={styles.suggestions}>
            <Text style={styles.reason}>
              {cityInput.trim() ? t("screenMatchingCatalogCities") : t("screenSuggestedCities")}
            </Text>
            <View style={styles.chipRow}>
              {citySuggestions.map((city) => {
                const selected =
                  target?.mode === "city" &&
                  target.city.toLowerCase() === city.name.toLowerCase();
                return (
                  <PressableScale
                    key={city.id}
                    style={[styles.cityChip, selected && styles.cityChipOn]}
                    onPress={() => selectCity(city.name)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Search in ${city.name}${city.stateName ? `, ${city.stateName}` : ""}`}
                  >
                    <Text style={[styles.cityChipText, selected && styles.cityChipTextOn]}>
                      {city.name}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </View>
        ) : null}

        <PressableScale
          style={[styles.nearBtn, nearActive && styles.nearBtnOn]}
          onPress={searchNearMe}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel={`Find ${kind === "hotels" ? "hotels" : "restaurants"} near me`}
          accessibilityHint={t("screenAsksForYourLocationOnce")}
          accessibilityState={{ selected: nearActive, busy: locating }}
        >
          {locating ? (
            <ActivityIndicator size="small" color={nearActive ? COLORS.background : COLORS.primary} />
          ) : (
            <LocateFixed color={nearActive ? COLORS.background : COLORS.primary} size={18} />
          )}
          <Text style={[styles.nearText, nearActive && styles.nearTextOn]}>
            {locating ? t("screenFindingYou") : t("screenUseMyLocation")}
          </Text>
        </PressableScale>
        <Text style={styles.reason}>{t("screenWeUseYourLocationOnceOnlyTo")}</Text>
        {locationNote ? (
          <View style={styles.note} accessibilityLiveRegion="polite">
            <Text style={styles.noteText}>{locationNote.text}</Text>
            {locationNote.settings ? (
              <PressableScale
                style={styles.settingsBtn}
                onPress={() => {
                  Linking.openSettings().catch(() => {});
                }}
                accessibilityRole="button"
                accessibilityLabel={t("screenOpenSettings")}
              >
                <Text style={styles.settingsText}>{t("screenOpenSettings")}</Text>
              </PressableScale>
            ) : null}
          </View>
        ) : null}

        <View style={styles.controlsRow}>
          <View style={styles.controlFlex}>
            <Action
              title={"Filters · " + countFilters}
              onPress={() =>
                setDraft({ radius: radiusKm, price: maxPrice, rating: minRating, allDay: applyOpenNow })
              }
            />
          </View>
          {!wideLayout ? (
            <View style={styles.viewToggle} accessibilityRole="tablist" accessibilityLabel={t("screenResultsView")}>
              {(["list", "map"] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <PressableScale
                    key={mode}
                    style={[styles.viewBtn, active && styles.viewBtnOn]}
                    onPress={() => setViewMode(mode)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={mode === "list" ? t("screenListView") : t("screenMapView")}
                  >
                    <Text style={[styles.viewText, active && styles.viewTextOn]}>
                      {mode === "list" ? t("screenList") : t("screenMap")}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          ) : null}
        </View>
        {maxPrice !== null && <Text style={styles.reason}>{t("screenOnlyPlacesWithAListedPriceAre")}</Text>}

        <View style={styles.resultsArea}>{renderResults()}</View>

        <View style={styles.essentialsWrap}>
          <EssentialsPanel center={center} />
        </View>
      </ScrollView>

      <Modal visible={!!draft} transparent animationType="none" onRequestClose={() => setDraft(null)}>
        {draft && (
          <SafeAreaView style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,.4)" }}>
            <View style={{ maxHeight: "95%", backgroundColor: COLORS.background, borderRadius: 20 }}>
              <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
                <Text style={styles.title}>{t("screenFilters")}</Text>
                <ChipGroup
                  label={t("screenWithin")}
                  options={RADIUS_OPTIONS}
                  value={draft.radius}
                  onChange={(radius) => setDraft({ ...draft, radius })}
                />
                {supported.rating && (
                  <ChipGroup
                    label={t("screenMinimumListedRating")}
                    options={RATING_OPTIONS}
                    value={draft.rating}
                    onChange={(rating) => setDraft({ ...draft, rating })}
                  />
                )}
                {supported.price && (
                  <ChipGroup
                    label={t("screenMaximumListedPrice")}
                    options={PRICE_OPTIONS}
                    value={draft.price}
                    onChange={(price) => setDraft({ ...draft, price })}
                  />
                )}
                {supported.opening && (
                  <ToggleChip
                    label={t("screenListed247")}
                    value={draft.allDay}
                    onChange={(allDay) => setDraft({ ...draft, allDay })}
                  />
                )}
                <View style={styles.note}>
                  <Text style={styles.noteText}>
                    Unavailable for current provider: {supported.unavailableLabels.join(", ")}.
                  </Text>
                  <Text style={styles.reason}>
                    {t("screenFiltersOnlyAppearWhenTheListingsProvider")}</Text>
                </View>
                <Action
                  title={t("screenReset")}
                  onPress={() =>
                    setDraft({ radius: DEFAULT_RADIUS_KM, rating: null, price: null, allDay: false })
                  }
                />
                <Action
                  title={t("screenApplyFilters")}
                  variant="primary"
                  onPress={() => {
                    setRadiusKm(draft.radius);
                    setOpenNow(draft.allDay);
                    setMinRating(draft.rating);
                    setMaxPrice(draft.price);
                    setDraft(null);
                  }}
                />
                <Action title={t("screenCancel")} onPress={() => setDraft(null)} />
              </ScrollView>
            </View>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 60,
    width: "100%",
    maxWidth: 1120,
    alignSelf: "center",
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: SPACING.xs,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  backText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.title,
    fontFamily: FONT_FAMILY.displayBold,
  },
  contextBanner: {
    marginTop: SPACING.sm,
    padding: SPACING.sm + 4,
    borderRadius: 12,
    backgroundColor: COLORS.elevated,
    gap: 2,
  },
  contextTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
  },
  searchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: SPACING.sm,
    marginTop: 4,
  },
  inputWrap: {
    flexGrow: 1,
    flexBasis: 145,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 4,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderColor: COLORS.border,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    paddingHorizontal: 0,
    minHeight: TOUCH_TARGET,
    paddingVertical: SPACING.sm,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  searchBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  hint: {
    marginTop: SPACING.xs,
    color: COLORS.warning,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  suggestions: {
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  cityChip: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
  },
  cityChipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  cityChipText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  cityChipTextOn: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
  },
  nearBtn: {
    marginTop: SPACING.sm + 4,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  nearBtnOn: {
    backgroundColor: COLORS.primary,
  },
  nearText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  nearTextOn: {
    color: COLORS.background,
  },
  reason: {
    marginTop: SPACING.xs,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  note: {
    marginTop: SPACING.sm,
    padding: SPACING.sm + 4,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    gap: SPACING.sm,
  },
  noteText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  settingsBtn: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
  },
  settingsText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  section: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  controlsRow: {
    marginTop: SPACING.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING.sm,
  },
  controlFlex: {
    flexShrink: 1,
  },
  viewToggle: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 3,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    gap: 4,
  },
  viewBtn: {
    minHeight: TOUCH_TARGET - 6,
    paddingHorizontal: SPACING.md,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
  },
  viewBtnOn: {
    backgroundColor: COLORS.primary,
  },
  viewText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  viewTextOn: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
  },
  resultsArea: {
    marginTop: SPACING.lg,
  },
  results: {
    gap: SPACING.md,
  },
  wideSplit: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.lg,
  },
  wideCol: {
    flex: 1,
    gap: SPACING.md,
  },
  essentialsWrap: {
    marginTop: SPACING.lg,
  },
  prompt: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  spinner: {
    marginTop: SPACING.md,
  },
});
