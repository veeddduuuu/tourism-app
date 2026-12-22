import { useAppLanguage } from "../providers/AppLanguageProvider";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { utilityStyles as s } from "../components/common/utilityStyles";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { GUIDE as G } from "../constants/colors";
import { FONT_FAMILY as F } from "../constants/typography";
import { useApiQuery } from "../hooks/useApiQuery";
import { cityForDay } from "../lib/itineraryStops";
import { forecastRainSummary, selectDestinationShortcuts } from "../lib/travelTools";
import { getCities } from "../services/endpoints/places";
import { apiGet } from "../services/http";
import { useAppStore } from "../stores/appStore";

interface Forecast {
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

const format = (n: number | null, unit: string) => (!Number.isFinite(n) ? "Unavailable" : `${n}${unit}`);

export default function WeatherScreen() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ city?: string }>();
  const initialCityParam = typeof params.city === "string" ? params.city.trim() : "";
  const appliedParamRef = useRef(false);

  const [linkFailed, setLinkFailed] = useState(false);
  const plan = useAppStore((state) => state.activePlan);
  const [searching, setSearching] = useState(true);
  const cities = useApiQuery((signal) => getCities(undefined, signal));
  const available = useMemo(
    () => (cities.data ?? []).filter((city) => city.lat !== null && city.lng !== null),
    [cities.data],
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState(initialCityParam);

  useEffect(() => {
    if (appliedParamRef.current || !initialCityParam || !available.length) return;
    const match = available.find(
      (item) =>
        item.name.toLowerCase() === initialCityParam.toLowerCase() ||
        initialCityParam.toLowerCase().includes(item.name.toLowerCase()),
    );
    if (match) {
      appliedParamRef.current = true;
      setChosen(match.id);
      setQuery(match.name);
      setSearching(false);
    }
  }, [available, initialCityParam]);

  const shortcuts = useMemo(
    () => selectDestinationShortcuts(available, plan?.destination, 6),
    [available, plan?.destination],
  );

  const matches = available.filter((item) =>
    `${item.name} ${item.stateName}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const city = available.find((item) => item.id === chosen);
  const idx =
    city && plan
      ? plan.itinerary.days.findIndex(
          (day) =>
            cityForDay(day, plan.destination).toLowerCase() === city.name.toLowerCase() &&
            !!day.stops?.some((stop) => stop.from_catalog && stop.place_id),
        )
      : -1;

  const weather = useApiQuery(
    (signal) =>
      city
        ? apiGet<Forecast>("/weather", { lat: city.lat, lng: city.lng }, { signal, timeoutMs: 16000 }).then(
            (data) => ({ ...data, cityId: city.id }),
          )
        : Promise.resolve(null),
    [city?.id],
  );

  const loadedForecast =
    !weather.loading && !weather.error && weather.data?.cityId === city?.id ? weather.data : null;
  const rainSummary = loadedForecast ? forecastRainSummary(loadedForecast.days) : null;

  const pickCity = (item: (typeof available)[number]) => {
    setChosen(item.id);
    setQuery(item.name);
    setSearching(false);
  };

  return (
    <JourneyScreen
      light
      parent="/tools"
      title={t("weather")}
      intro={t("screenSevenDayOutlookWithIndiaTimestampsAnd")}
    >
      <View style={s.panel}>
        <Text style={s.heading}>{t("screenForecastCity")}</Text>
        <TextInput
          value={query}
          onFocus={() => setSearching(true)}
          onChangeText={(text) => {
            setQuery(text);
            setSearching(true);
            setChosen(null);
          }}
          accessibilityLabel={t("screenFindAForecastCity")}
          placeholder={t("screenFindACityOrState")}
          placeholderTextColor={G.secondary}
          style={s.input}
        />
        {!!query && (
          <View style={s.row}>
            <Action
              title={t("screenClearCity")}
              onPress={() => {
                setQuery("");
                setChosen(null);
                setSearching(true);
              }}
            />
          </View>
        )}
        <QueryFeedback
          loading={cities.loading}
          error={cities.error}
          retry={cities.refetch}
          empty={!available.length ? t("screenNoCitiesAreAvailableForForecastsRight") : undefined}
        />
        {searching && query.trim() !== "" && !matches.length && !!available.length && (
          <Text style={s.muted}>{t("screenNoMatchingCityTryAnotherSpelling")}</Text>
        )}
        {searching && !!available.length && (
          <>
            <Text style={s.tag}>{query.trim() ? "MATCHING CITIES" : "DESTINATION SHORTCUTS"}</Text>
            <View style={s.row}>
              {(query.trim() ? matches.slice(0, 12) : shortcuts).map((item) => (
                <Action
                  key={item.id}
                  title={`${item.name} · ${item.stateName}`}
                  onPress={() => pickCity(item)}
                />
              ))}
            </View>
          </>
        )}
      </View>

      {city ? (
        <>
          <View style={styles.cityHeader}>
            <Text style={s.heading}>
              {city.name} · {city.stateName}
            </Text>
            <Action title={t("screenChangeCity")} onPress={() => setSearching(true)} />
          </View>

          <QueryFeedback loading={weather.loading} error={weather.error} retry={weather.refetch} />

          {!weather.loading && weather.error ? (
            <View style={[s.panel, styles.unavailablePanel]}>
              <Text style={s.tag}>FORECAST UNAVAILABLE</Text>
              <Text style={s.muted}>
                Live seven-day forecast for {city.name} could not be loaded right now. Check your connection or try again shortly. You can still review rain alternatives or nearby indoor places below.
              </Text>
            </View>
          ) : null}

          {loadedForecast && !loadedForecast.days.length ? (
            <View style={[s.panel, styles.unavailablePanel]}>
              <Text style={s.tag}>FORECAST UNAVAILABLE</Text>
              <Text style={s.muted}>
                No daily forecast entries were returned for {city.name}. Try refreshing shortly.
              </Text>
              <Action title={t("screenRefreshForecast")} onPress={weather.refetch} />
            </View>
          ) : null}

          {loadedForecast && loadedForecast.days.length > 0 ? (
            <>
              <View style={s.panel}>
                <Text style={s.tag}>SEVEN-DAY OUTLOOK</Text>
                <Text style={s.muted}>
                  Open-Meteo · {loadedForecast.cached ? t("screenCachedForecast") : t("screenFetchedForecast")} ·{" "}
                  {new Date(loadedForecast.fetchedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} ·
                  India time
                </Text>
                <View style={s.row}>
                  <Action title={t("screenRefreshForecast")} onPress={weather.refetch} />
                </View>
              </View>

              {rainSummary?.hasRainRisk ? (
                <View style={[s.panel, styles.rainAlert]}>
                  <Text style={styles.rainTag}>RAIN ALTERNATIVES ADVISED</Text>
                  <Text style={s.muted}>
                    {rainSummary.wetDayCount} {rainSummary.wetDayCount === 1 ? t("screenDayShows") : t("screenDaysShow")} elevated rain or weather caution
                    {rainSummary.peakRainChance !== null ? ` (up to ${rainSummary.peakRainChance}% rain chance)` : ""}. Consider covered museums, heritage halls or local food stops.
                  </Text>
                  <View style={s.row}>
                    {idx >= 0 ? (
                      <Action
                        variant="primary"
                        title={t("screenReviewRainAlternatives")}
                        onPress={() => router.push({ pathname: "/rain-plan", params: { day: String(idx) } })}
                      />
                    ) : (
                      <Action
                        variant="primary"
                        title={`Explore places in ${city.name}`}
                        onPress={() => router.push({ pathname: "/search", params: { q: city.name } })}
                      />
                    )}
                    <Action
                      title={`Nearby stays & food in ${city.name}`}
                      onPress={() => router.push({ pathname: "/listings", params: { city: city.name } })}
                    />
                  </View>
                </View>
              ) : null}

              <View style={s.row}>
                {loadedForecast.days.map((day) => (
                  <View
                    key={day.date}
                    style={[
                      s.panel,
                      styles.dayCard,
                      day.level === "caution" ? styles.cautionCard : null,
                    ]}
                  >
                    <Text style={day.level === "caution" ? styles.rainTag : s.tag}>
                      {new Date(`${day.date}T12:00:00+05:30`).toLocaleDateString("en-IN", {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                        timeZone: "Asia/Kolkata",
                      })}
                    </Text>
                    <Text style={s.heading}>
                      {format(day.highC, "°")} / {format(day.lowC, "°C")}
                    </Text>
                    <Text style={s.muted}>
                      Rain chance: {format(day.rainChance, "%")} · Mean cloud: {format(day.cloudCover, "%")}
                    </Text>
                    <Text style={styles.dayTitle}>{day.title}</Text>
                    <Text style={s.muted}>{day.advice}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <View style={s.panel}>
            <Text style={s.heading}>Destination shortcuts for {city.name}</Text>
            <View style={s.row}>
              {idx >= 0 && !rainSummary?.hasRainRisk ? (
                <Action
                  variant="primary"
                  title={t("screenReviewRainAlternatives")}
                  onPress={() => router.push({ pathname: "/rain-plan", params: { day: String(idx) } })}
                />
              ) : null}
              <Action
                title={`Nearby stays & food`}
                onPress={() => router.push({ pathname: "/listings", params: { city: city.name } })}
              />
              {city.stateName ? (
                <Action
                  title={`Offline guide · ${city.stateName}`}
                  onPress={() => router.push({ pathname: "/offline", params: { region: city.stateName ?? "" } })}
                />
              ) : null}
            </View>
          </View>
        </>
      ) : null}

      <View style={s.row}>
        <Action
          title={t("screenWeatherDataByOpenMeteo")}
          onPress={() => {
            void Linking.openURL("https://open-meteo.com/").catch(() => setLinkFailed(true));
          }}
        />
      </View>
      {linkFailed && <Text selectable style={s.muted}>{t("screenWeatherSourceHttpsOpenMeteoCom")}</Text>}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  cityHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 },
  unavailablePanel: { borderColor: G.warning, backgroundColor: "#FDF7F2" },
  rainAlert: { borderColor: G.emphasis, backgroundColor: "#FDF7F2" },
  rainTag: { color: G.emphasis, fontFamily: F.sansBold, fontSize: 13, letterSpacing: 0.6 },
  dayCard: { flexBasis: 250, flexShrink: 1, flexGrow: 1 },
  cautionCard: { borderColor: G.warning, backgroundColor: "#FFFBF5" },
  dayTitle: { color: G.text, fontFamily: F.sansBold, fontSize: 16 },
});
