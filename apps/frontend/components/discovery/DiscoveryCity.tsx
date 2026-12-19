import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ArrowUpRight } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import type { QueryResult } from "../../hooks/useApiQuery";
import { nearbyCity } from "../../lib/discovery/catalog";
import { locateForDiscovery } from "../../lib/discovery/locateCity";
import { chooseDiscoveryCity, type DiscoveryCity } from "../../lib/discovery/preferences";
import { matchesRegion } from "../../lib/regions";
import type { CatalogCity } from "../../services/contracts";
import { Action, guideStyles as s, QueryFeedback } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { RegionFilter } from "./Regions";

const batchSize = 8;

export function cityMatches(cities: CatalogCity[] | null, query: string, state?: string) {
  return cities?.filter(city => (!state || city.stateName === state) && matchesRegion(city.name, query)) ?? [];
}

export function openCityMap(city: DiscoveryCity) {
  router.push({ pathname: "/map", params: { city: city.name, ...(city.stateName ? { selected: city.stateName } : {}) } });
}

export function CitySuggestions({ cities }: { cities: CatalogCity[] }) {
  const [limit, setLimit] = useState(batchSize);
  if (!cities.length) return null;
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>Cities · {cities.length}</Text>
    {cities.slice(0, limit).map(city => <PressableScale key={city.id}
      accessibilityLabel={`Explore ${city.name}${city.stateName ? `, ${city.stateName}` : ""} on map`}
      style={styles.city} onPress={() => openCityMap(city)}>
      <View style={styles.copy}>
        <Text style={styles.name}>{city.name}</Text>
        {!!city.stateName && <Text style={s.secondary}>{city.stateName}</Text>}
      </View>
      <ArrowUpRight color={G.action} size={20} />
    </PressableScale>)}
    {limit < cities.length && <Action title="More matching cities" onPress={() => setLimit(limit + batchSize)} />}
  </View>;
}

export default function DiscoveryCityPicker({ directory, city }: {
  directory: QueryResult<CatalogCity[]>;
  city: DiscoveryCity | null;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(batchSize);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");
  const [suggestion, setSuggestion] = useState<CatalogCity | null>(null);
  const matches = cityMatches(directory.data, query);

  async function suggest() {
    if (!directory.data) return;
    setMessage("");
    setSuggestion(null);
    setLocating(true);
    try {
      const position = await locateForDiscovery();
      const nearby = position && nearbyCity(directory.data, position.lat, position.lng, position.accuracy);
      if (nearby) setSuggestion(nearby);
      else setMessage(position
        ? "No catalog city is close enough to your location. Choose a city below."
        : "Location access is off. Choose a city below, or allow location in settings and try again.");
    } catch {
      setMessage("Your location is unavailable. Choose a city below or try again.");
    } finally {
      setLocating(false);
    }
  }

  function choose(next: CatalogCity | null) {
    setSuggestion(null);
    setMessage("");
    void chooseDiscoveryCity(next);
  }

  return <View style={s.group}>
    <View style={s.row}>
      <Action title="All India (clear discovery city)" onPress={() => choose(null)} />
      <Action title="Suggest a city near me" loading={locating} disabled={!directory.data}
        onPress={() => { void suggest(); }} />
    </View>
    {!!message && <Text accessibilityRole="alert" style={s.body}>{message}</Text>}
    {suggestion && <View style={s.group}>
      <Text accessibilityLiveRegion="polite" style={s.body}>
        Nearby catalog city · {[suggestion.name, suggestion.stateName].filter(Boolean).join(", ")}
      </Text>
      <Action title={`Use ${suggestion.name} as discovery city`} onPress={() => choose(suggestion)} />
    </View>}
    <RegionFilter label="Find a discovery city" value={query} change={value => { setQuery(value); setLimit(batchSize); }}
      hint="Choose a catalog city by name. You can choose any city in this list." />
    <QueryFeedback loading={directory.loading} error={directory.error} retry={directory.refetch}
      empty={!matches.length ? "No catalog cities match. Try another name." : undefined} />
    {matches.slice(0, limit).map(item => <PressableScale key={item.id} style={styles.city}
      accessibilityLabel={`Set discovery city to ${item.name}${item.stateName ? `, ${item.stateName}` : ""}`}
      accessibilityState={{ selected: city?.id === item.id }} onPress={() => choose(item)}>
      <View style={styles.copy}>
        <Text style={styles.name}>{item.name}</Text>
        {!!item.stateName && <Text style={s.secondary}>{item.stateName}</Text>}
      </View>
      {city?.id === item.id && <Text style={s.secondary}>Selected</Text>}
    </PressableScale>)}
    {limit < matches.length && <Action title="More discovery cities" onPress={() => setLimit(limit + batchSize)} />}
  </View>;
}

const styles = StyleSheet.create({
  city: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
    backgroundColor: G.surface, borderRadius: 12, borderWidth: 1, borderColor: G.line },
  copy: { flex: 1, gap: 3 },
  name: { ...typeStyles.action, color: G.text },
});
