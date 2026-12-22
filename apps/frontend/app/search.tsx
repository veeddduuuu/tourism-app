import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useRef, useState } from "react";
import { Keyboard, StyleSheet, View, type TextInput as Input } from "react-native";
import { Search, X } from "lucide-react-native";
import { router, useLocalSearchParams } from "expo-router";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import DiscoveryCityPicker, { cityMatches, CitySuggestions, openCityMap } from "../components/discovery/DiscoveryCity";
import { DiscoveryLabel } from "../components/discovery/Regions";
import SearchFilters from "../components/discovery/SearchFilters";
import SearchResults from "../components/discovery/SearchResults";
import { useTourVisit } from "../components/tour/TourProvider";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import { validQuery } from "../lib/discovery/catalog";
import { addRecentSearch, clearRecentSearches, useDiscoveryPreferences } from "../lib/discovery/preferences";
import { getCatalogStates } from "../services/endpoints/catalog";
import { getCities } from "../services/endpoints/places";
import { useSuvidha } from "../stores/suvidhaStore";

export default function SearchScreen() {
  const { t } = useAppLanguage();
  useTourVisit("search");
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initial = typeof q === "string" ? q : "";
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(validQuery(initial) ? initial.trim() : "");
  const [invalid, setInvalid] = useState(!!initial.trim() && !validQuery(initial));
  const [filter, setFilter] = useState<{ state?: string; month?: number }>({});
  const [chooseCity, setChooseCity] = useState(false);
  const prefs = useDiscoveryPreferences();
  const input = useRef<Input>(null);
  const { largeText } = useSuvidha();
  const directory = useApiQuery(getCatalogStates);
  const cities = useApiQuery(signal => getCities(undefined, signal));
  const typed = draft.trim();
  const suggestions = validQuery(typed) ? cityMatches(cities.data, typed, filter.state) : [];
  const showingResults = !!query || (!typed && !!(filter.state || filter.month));
  const city = prefs.city;

  function edit(value: string) {
    setDraft(value);
    setInvalid(false);
    if (value.trim() !== query) setQuery("");
  }

  function submit(value: string) {
    const next = value.trim();
    if (!validQuery(next)) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    Keyboard.dismiss();
    setInvalid(false);
    setDraft(next);
    setQuery(next);
    void addRecentSearch(next);
  }

  return <JourneyScreen light title={t("screenSearchIndia")}>
    <View style={s.group}>
      <DiscoveryLabel label={t("screenPlacesCitiesDishesFestivalsAndStories")} activity={draft}
        hint={t("screenTryAPlaceARegionalCapitalOr")} />
      <View style={styles.field}>
        <TextInput ref={input} style={[styles.input, largeText && styles.large, invalid && styles.invalid]}
          value={draft} onChangeText={edit} placeholder={t("screenTryPune")} accessibilityLabel={t("screenSearchAllContent")}
          returnKeyType="search" onSubmitEditing={() => submit(draft)} />
        {!!draft && <PressableScale accessibilityLabel={t("screenClearSearch")} style={styles.clear}
          onPress={() => { edit(""); input.current?.focus(); }}><X size={20} color={G.action} /></PressableScale>}
      </View>
      {invalid && <Text accessibilityRole="alert" style={[s.secondary, styles.error]}>
        {typed.length > 200 ? t("screenUse200CharactersOrFewer") : t("screenEnterAtLeastTwoCharacters")}
      </Text>}
      <Action variant="primary" title={t("screenSearch")} icon={<Search size={20} color={G.inverse} />}
        onPress={() => submit(draft)} />
      <SearchFilters value={filter} change={setFilter} states={directory} />
    </View>
    <View style={s.group}>
      <View style={s.row}>
        <Action title={`Discovery city · ${city?.name ?? "All India"}`} onPress={() => setChooseCity(open => !open)} />
        {city && <Action title={`Map of ${city.name}`} onPress={() => openCityMap(city)} />}
        <Action title={city ? `Short outings · ${city.name}` : t("screenShortOutings")} onPress={() => router.push({
          pathname: "/outings",
          params: { ...(city ? { city: city.name } : {}), ...(filter.state ? { state: filter.state } : {}) },
        })} />
        <Action title={city ? `Aaroh Trails · ${city.name}` : t("screenAarohTrails")} onPress={() => router.push({
          pathname: "/trails",
          params: { ...(city ? { city: city.name } : {}), ...(filter.state ? { state: filter.state } : {}) },
        })} />
        <Action title={t("screenBrowseStates")} onPress={() => router.push("/states")} />
      </View>
      {chooseCity && <DiscoveryCityPicker directory={cities} city={prefs.city} />}
      {prefs.storageError && <Text accessibilityRole="alert" style={s.secondary}>
        {t("screenYourDeviceStorageIsUnavailableChangesMay")}</Text>}
    </View>
    {!typed && !!prefs.recent.length && <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>{t("screenRecentSearches")}</Text>
      <View style={s.row}>
        {prefs.recent.map(recent => <Action key={recent} title={recent} onPress={() => submit(recent)} />)}
        <Action title={t("screenClearRecentSearches")} onPress={() => { void clearRecentSearches(); }} />
      </View>
    </View>}
    <CitySuggestions key={typed + (filter.state ?? "")} cities={suggestions} />
    {showingResults && <SearchResults key={JSON.stringify([query, filter.state, filter.month])}
      query={query} {...filter} directory={directory} hasCities={!!suggestions.length} />}
  </JourneyScreen>;
}

const styles = StyleSheet.create({
  field: { justifyContent: "center" },
  input: { fontSize: 16, minHeight: 52, paddingVertical: 12, paddingRight: 52 },
  large: { fontSize: 20 },
  invalid: { borderColor: G.danger },
  error: { color: G.danger },
  clear: { position: "absolute", right: 2, alignItems: "center", justifyContent: "center", borderRadius: 12 },
});
