import { utilityStyles as s } from "../components/common/utilityStyles";
import { useAppStore } from "../stores/appStore";
import { cityForDay } from "../lib/itineraryStops";
import { GUIDE as G } from "../constants/colors";
import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { router } from "expo-router";
import JourneyScreen, { Action, QueryFeedback } from "../components/common/JourneyScreen";
import { useApiQuery } from "../hooks/useApiQuery";
import { apiGet } from "../services/http";
import { getCities } from "../services/endpoints/places";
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
  const [linkFailed, setLinkFailed] = useState(false);
  const plan = useAppStore((state) => state.activePlan);
  const [searching, setSearching] = useState(true);
  const cities = useApiQuery((signal) => getCities(undefined, signal));
  const available = (cities.data ?? []).filter((city) => city.lat !== null && city.lng !== null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const matches = available.filter((item) =>
    `${item.name} ${item.stateName}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const city = available.find((item) => item.id === chosen);
  const idx =
    city && plan
      ? plan.itinerary.days.findIndex(
          (day) =>
            cityForDay(day, plan.destination).toLowerCase() === city.name.toLowerCase() &&
            !!day.stops?.some((s) => s.from_catalog && s.place_id),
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
  return (
    <JourneyScreen light parent="/tools" title="Weather">
      <Text style={s.heading}>Forecast city</Text>
      <TextInput
        value={query}
        onFocus={() => setSearching(true)}
        onChangeText={(text) => {
          setQuery(text);
          setSearching(true);
          setChosen(null);
        }}
        accessibilityLabel="Find a forecast city"
        placeholder="Find a city or state"
        placeholderTextColor={G.secondary}
        style={s.input}
      />
      {!!query && (
        <Action
          title="Clear city"
          onPress={() => {
            setQuery("");
            setChosen(null);
            setSearching(true);
          }}
        />
      )}
      <QueryFeedback
        loading={cities.loading}
        error={cities.error}
        retry={cities.refetch}
        empty={!available.length ? "No cities are available for forecasts right now." : undefined}
      />
      {searching && query.trim() !== "" && !matches.length && !!available.length && (
        <Text style={s.muted}>No matching city. Try another spelling.</Text>
      )}
      {searching && (
        <View style={s.row}>
          {matches.slice(0, query ? 12 : 5).map((item) => (
            <Action
              key={item.id}
              title={item.name + " · " + item.stateName}
              onPress={() => {
                setChosen(item.id);
                setQuery(item.name);
                setSearching(false);
              }}
            />
          ))}
        </View>
      )}
      <Text style={s.muted}>Seven-day outlook. Check local alerts before travelling.</Text>
      {city ? (
        <>
          <Text style={s.heading}>
            {city.name} · {city.stateName}
          </Text>
          <QueryFeedback loading={weather.loading} error={weather.error} retry={weather.refetch} />
          {!weather.loading && !weather.error && weather.data?.cityId === city.id ? (
            <>
              <Text style={s.muted}>
                Open-Meteo · {weather.data.cached ? "Cached forecast" : "Fetched forecast"} ·{" "}
                {new Date(weather.data.fetchedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} ·
                India time
              </Text>
              <View style={s.row}>
                {weather.data.days.map((day) => (
                  <View
                    key={day.date}
                    style={[
                      s.panel,
                      {
                        flexBasis: 250,
                        flexShrink: 1,
                        flexGrow: 1,
                        borderColor: day.level === "caution" ? G.warning : G.line,
                      },
                    ]}
                  >
                    <Text style={s.tag}>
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
                    <Text style={s.heading}>{day.title}</Text>
                    <Text style={s.muted}>{day.advice}</Text>
                  </View>
                ))}
              </View>
              <Action title="Refresh forecast" onPress={weather.refetch} />
            </>
          ) : null}
        </>
      ) : null}
      {idx >= 0 && (
        <Action
          title="Review rain alternatives"
          onPress={() => router.push({ pathname: "/rain-plan", params: { day: String(idx) } })}
        />
      )}
      <Action
        title="Weather data by Open-Meteo ↗"
        onPress={() => {
          void Linking.openURL("https://open-meteo.com/").catch(() => setLinkFailed(true));
        }}
      />
      {linkFailed && <Text selectable style={s.muted}>Weather source · https://open-meteo.com/</Text>}
    </JourneyScreen>
  );
}
