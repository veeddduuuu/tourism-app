import { editorialStyles } from "../constants/editorialStyles";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Keyboard, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { LocateFixed, Search } from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import { ChipGroup, ToggleChip, type ChipOption } from "../components/listings/FilterChips";
import KindTabs from "../components/listings/KindTabs";
import ListingCard from "../components/listings/ListingCard";
import ResultsHeader from "../components/listings/ResultsHeader";
import StatusPanel, { type StatusPanelProps } from "../components/listings/StatusPanel";
import { currentAgeS, freshnessLabel, providerLabel } from "../components/listings/format";
import COLORS from "../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { useApiQuery } from "../hooks/useApiQuery";
import {
  getListings,
  type ApiError,
  type ListingKind,
  type ListingsQuery,
  type ListingsResponse,
} from "../services/endpoints";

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

type SearchTarget =
  | { mode: "city"; city: string }
  | { mode: "near"; lat: number; lng: number };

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
  return target.mode === "city"
    ? `city:${target.city.toLowerCase()}`
    : `near:${target.lat},${target.lng}`;
}

/** ~100 m is plenty for a radius search and keeps exact positions out of URLs and caches. */
const roundCoord = (v: number) => Math.round(v * 1000) / 1000;

// Opened from a deep link there is nothing to go back to; fall back to Home.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

function errorPanel(error: ApiError, noun: string, retry: () => void): StatusPanelProps {
  // Gate 4: no provider approved yet. Not a failure, so no retry and no error styling.
  if (error.code === "provider_not_configured") {
    return {
      tone: "info",
      title: "Hotel and restaurant listings are coming soon.",
      body: "We're finalising a listings partner.",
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
        ? "Our listings partner isn't responding. Please try again."
        : "Please try again.",
    footnote: error.requestId ? `Reference: ${error.requestId}` : undefined,
    action: retryAction,
  };
}

/**
 * Hotels and restaurants from an external provider (§5.12). The provider is
 * still Gate 4, so today every search answers `provider_not_configured` and
 * this screen shows a "coming soon" state — never placeholder listings.
 */
export default function ListingsScreen() {
  const params = useLocalSearchParams<{ city?: Param; kind?: Param }>();
  const initialCity = firstParam(params.city) ?? "";

  const [kind, setKind] = useState<ListingKind>(
    firstParam(params.kind) === "restaurants" ? "restaurants" : "hotels"
  );
  const [cityInput, setCityInput] = useState(initialCity);
  const [cityHint, setCityHint] = useState(false);
  const [target, setTarget] = useState<SearchTarget | null>(
    initialCity ? { mode: "city", city: initialCity } : null
  );
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [openNow, setOpenNow] = useState(false);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<LocationNote | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const noun = kind === "hotels" ? "hotels" : "restaurants";
  const applyOpenNow = kind === "restaurants" && openNow;
  const key = targetKey(target);

  const result = useApiQuery<Loaded | null>(
    (signal) => {
      if (!target) return Promise.resolve(null);
      const query: ListingsQuery = {
        ...(target.mode === "city"
          ? { city: target.city }
          : { lat: target.lat, lng: target.lng }),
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
    [kind, key, radiusKm, applyOpenNow, minRating, maxPrice]
  );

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

  const submitCity = () => {
    const city = cityInput.trim();
    if (!city) {
      setCityHint(true);
      return;
    }
    Keyboard.dismiss();
    setCityHint(false);
    setLocationNote(null);
    search({ mode: "city", city });
  };

  // Permission is asked only here, when the user taps "Near me".
  const searchNearMe = async () => {
    if (locating) return;
    Keyboard.dismiss();
    setLocating(true);
    setLocationNote(null);
    setCityHint(false);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocationNote(
          permission.canAskAgain
            ? { text: "Location wasn't shared. You can search by city instead.", settings: false }
            : {
                text: "Location access is off for this app. Turn it on in Settings, or search by city.",
                settings: Platform.OS !== "web",
              }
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

  const renderResults = () => {
    if (!target) {
      return <Text style={styles.prompt}>Search a city or use Near me to find {noun}.</Text>;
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
        {count ? (
          response.data.map((listing) => (
            <ListingCard key={listing.id} listing={listing} providerName={providerName} />
          ))
        ) : (
          <StatusPanel
            tone="info"
            title={`No ${noun} match these filters.`}
            body="Try a wider distance or fewer filters."
          />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PressableScale
          onPress={goBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </PressableScale>
        <Text style={styles.title} accessibilityRole="header">
          Hotels & restaurants
        </Text>
        <Text style={styles.sub}>Find places to stay and eat, with links to book.</Text>

        <KindTabs value={kind} onChange={setKind} />

        <View style={styles.searchRow}>
          <View style={styles.inputWrap}>
            <Search color={COLORS.subtitle} size={18} />
            <TextInput
              style={styles.input}
              value={cityInput}
              onChangeText={(text) => {
                setCityInput(text);
                if (cityHint) setCityHint(false);
              }}
              placeholder="City, e.g. Jaipur"
              placeholderTextColor={COLORS.subtitle}
              returnKeyType="search"
              onSubmitEditing={submitCity}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={80}
              accessibilityLabel="City"
              accessibilityHint={`Search ${noun} in this city`}
            />
          </View>
          <PressableScale
            style={styles.searchBtn}
            onPress={submitCity}
            accessibilityRole="button"
            accessibilityLabel={`Search ${noun} by city`}
          >
            <Text style={styles.searchBtnText}>Search</Text>
          </PressableScale>
        </View>
        {cityHint ? (
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            Enter a city to search.
          </Text>
        ) : null}

        <PressableScale
          style={[styles.nearBtn, nearActive && styles.nearBtnOn]}
          onPress={searchNearMe}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel={`Find ${noun} near me`}
          accessibilityHint="Asks for your location once"
          accessibilityState={{ selected: nearActive, busy: locating }}
        >
          {locating ? (
            <ActivityIndicator size="small" color={nearActive ? COLORS.background : COLORS.primary} />
          ) : (
            <LocateFixed color={nearActive ? COLORS.background : COLORS.primary} size={18} />
          )}
          <Text style={[styles.nearText, nearActive && styles.nearTextOn]}>
            {locating ? "Finding you…" : "Near me"}
          </Text>
        </PressableScale>
        <Text style={styles.reason}>We use your location once, only to find places near you.</Text>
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
                accessibilityLabel="Open Settings"
              >
                <Text style={styles.settingsText}>Open Settings</Text>
              </PressableScale>
            ) : null}
          </View>
        ) : null}

        <Text style={styles.section} accessibilityRole="header">
          Filters
        </Text>
        <View style={styles.filters}>
          {kind === "restaurants" ? (
            <ToggleChip label="Listed 24/7" value={openNow} onChange={setOpenNow} />
          ) : null}
          <ChipGroup
            label="Minimum provider rating (unknowns excluded)"
            options={RATING_OPTIONS}
            value={minRating}
            onChange={setMinRating}
          />
          <ChipGroup
            label="Maximum known price (unknowns excluded)"
            options={PRICE_OPTIONS}
            value={maxPrice}
            onChange={setMaxPrice}
          />
          <ChipGroup label="Within" options={RADIUS_OPTIONS} value={radiusKm} onChange={setRadiusKm} />
        </View>

        <View style={styles.resultsArea}>{renderResults()}</View>
      </ScrollView>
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
    ...editorialStyles.title,
  },
  sub: {
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  searchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  inputWrap: {
    flexGrow: 1,
    flexBasis: 180,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 4,
    ...editorialStyles.raisedCard,
  },
  input: {
    flex: 1,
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
  filters: {
    gap: SPACING.md,
  },
  resultsArea: {
    marginTop: SPACING.lg,
  },
  results: {
    gap: SPACING.md,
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
