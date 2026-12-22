import { useAppLanguage } from "../../providers/AppLanguageProvider";
import DailyDiscovery from "../../components/discovery/DailyDiscovery";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import { ChevronDown, Heart, MapPin, Search, UserRound } from "lucide-react-native";
import { Action, guideStyles as s, QueryFeedback } from "../../components/common/JourneyScreen";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import ExploreCard from "../../components/explore/ExploreCard";
import ExploreMap from "../../components/explore/ExploreMap";
import {
  Chip, CityPicker, DatePicker, DateSummary, Directory, ExploreSheet,
  RadiusPicker, RegionsPicker, SearchField, Strip,
} from "../../components/explore/ExploreControls";
import { GUIDE as G } from "../../constants/colors";
import { useApiQuery } from "../../hooks/useApiQuery";
import { cityForFix, memoryCard, monthsInSeason, passportCard } from "../../lib/explore/candidates";
import {
  cardKey, coordinates, distanceKm, indiaTime, rankFeed, scopeLabel, TOPICS, VIEWS, weekendDates,
  type Coordinates, type FeedCard, type RankedCard, type ViewName,
} from "../../lib/explore/feed";
import { createFeedSources, loadFeed } from "../../lib/explore/loadFeed";
import { readNearbyLocation } from "../../lib/explore/location";
import { DEFAULT_FILTERS, EMPTY_FEEDBACK, rememberCity, type Filters, type SelectedCity } from "../../lib/explore/preferences";
import { useExplorePreferences } from "../../lib/explore/useExplorePreferences";
import { cityForDay } from "../../lib/itineraryStops";
import { loadManualVisits, loadMemories, saveManualVisit } from "../../lib/memoryStorage";
import { useAppAuth } from "../../providers/authContext";
import { getCatalogStates } from "../../services/endpoints/catalog";
import { getPassport } from "../../services/endpoints/passport";
import { getCities } from "../../services/endpoints/places";
import { useAppStore } from "../../stores/appStore";
import { retryWishlist, toggleWishlist, useWishlist } from "../../stores/wishlistStore";

const PAGE_SIZE = 8;
type Sheet = "Choose city" | "Date range" | "More" | "States and regions" | "Feed preferences";
const viewLabels = {
  "For you": "screenForYou", Nearby: "screenNearby", Weekend: "screenWeekend", India: null,
} as const;
const sheetLabels = {
  "Choose city": "screenChooseCity", "Date range": "screenDateRange", More: "screenMore",
  "States and regions": "screenStatesRegions", "Feed preferences": "screenFeedPreferences",
} as const satisfies Record<Sheet, string>;
const topicLabels = {
  Food: "screenFood", History: "screenHistory", Events: "screenEvents",
  Nature: "screenNature", Culture: "screenCulture", Shopping: "screenShopping",
} as const;
type Notice = { message: string; undo?: () => Promise<void> | void; alert?: boolean };

export default function ExploreScreen() {
  const { isLoaded, userId } = useAppAuth();
  if (!isLoaded) return <SafeAreaView style={s.screen}><QueryFeedback loading error={null} retry={() => {}} /></SafeAreaView>;
  return <Explore owner={userId} key={userId ?? "device"} />;
}

function Explore({ owner }: { owner: string | null }) {
  const { t, direction } = useAppLanguage();
  const { prefs, ready, error, update, syncClock, retry } = useExplorePreferences(owner);
  const { filters, city } = prefs;
  const wishlist = useWishlist();
  const wishlistIds = useRef(wishlist.ids);
  wishlistIds.current = wishlist.ids;
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const plan = useAppStore(state => state.activePlan ?? state.savedPlan);
  const draft = useAppStore(state => state.plannerDraft ?? state.tripPrefs);
  const cities = useApiQuery(signal => getCities(undefined, signal));
  const states = useApiQuery(getCatalogStates);
  const directory = states.data ?? [];
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<Sheet>();
  const [gps, setGPS] = useState<Coordinates>();
  const locationRequest = useRef(0);
  const [locating, setLocating] = useState(false);
  const [locationAlert, setLocationAlert] = useState<{ message: string; settings?: boolean }>();
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);
  const actionPending = useRef(false);
  const [page, setPage] = useState(PAGE_SIZE);
  const [deck, setDeck] = useState<{ key: string; positions: Map<string, number> }>();
  const [memory, setMemory] = useState<string>();
  const scroll = useRef<ScrollView>(null);
  const [feedSources] = useState(createFeedSources);
  const day = prefs.day?.date ?? indiaTime(new Date()).day;
  const hour = prefs.day?.hour ?? indiaTime(new Date()).hour;
  const revision = prefs.day?.revision ?? 0;
  const dates = filters.date === "Today" ? { start: day, end: day }
    : filters.date === "Date range" ? filters.range : filters.view === "Weekend" ? weekendDates(day) : undefined;
  const nearby = filters.view === "Nearby";
  const weekend = filters.view === "Weekend";
  const national = filters.view === "India";
  const origin = national ? undefined : city ? coordinates(city.lat, city.lng) : gps;
  const gpsCity = useMemo(() => gps && cities.data ? cityForFix(cities.data, gps, distanceKm) : undefined, [gps, cities.data]);
  const cityName = national ? undefined : city?.name ?? gpsCity?.name;
  const stateName = national ? filters.state : city?.stateName ?? gpsCity?.stateName ?? undefined;
  const regionStates = national && filters.region ? directory.filter(item => item.region === filters.region).map(item => item.name) : undefined;
  const trip = plan ? {
    destinations: [...new Set([...plan.destination.split(",").map(name => name.trim()),
      ...plan.itinerary.days.map(item => cityForDay(item, plan.destination))])],
    phase: day < plan.start_date ? "preparing" as const : day > plan.end_date ? "returned" as const : "active" as const,
    dates: { start: plan.start_date, end: plan.end_date },
  } : draft ? {
    destinations: draft.destination.split(",").map(name => name.trim()), phase: "preparing" as const,
    dates: { start: draft.startDate, end: draft.endDate },
  } : undefined;

  useFocusEffect(useCallback(() => {
    syncClock();
    if (!prefs.memories) return;
    let active = true;
    // Read only the ID into the feed. Notes, locations and images stay in Safarnama.
    void loadMemories().then(entries => { if (active) setMemory(entries[0]?.id); })
      .catch(() => { if (active) setMemory(undefined); });
    return () => { active = false; };
  }, [prefs.memories, syncClock]));

  const passport = useApiQuery(signal => owner ? getPassport(signal) : Promise.resolve(null), [owner]);
  const key = JSON.stringify([
    filters.view, cityName, stateName, national && filters.region, origin?.lat, origin?.lng,
    filters.radiusKm, dates?.start, dates?.end, day, filters.savedOnly,
    national && filters.region ? regionStates : null,
  ]);
  const feed = useApiQuery(async signal => {
    if (!ready || !wishlist.loaded) return null;
    const response = await loadFeed({
      view: filters.view, city: cityName, state: stateName, region: national ? filters.region : undefined,
      states: directory, origin, radiusKm: filters.radiusKm, day, dates,
      savedIds: wishlist.ids, savedOnly: filters.savedOnly,
    }, signal, feedSources);
    return { ...response, key };
  }, [key, ready, wishlist.loaded, wishlist.ids]);
  const current = feed.data?.key === key ? feed.data : undefined;
  const forYou = filters.view === "For you";
  const challenge = forYou ? passportCard(passport.data?.challenge) : undefined;
  const seasons = useMemo(() => new Map(states.data?.map(state => [state.name, monthsInSeason(state.bestSeason)])), [states.data]);
  const cards = (current?.cards ?? []).flatMap(item => {
    const season = item.scope.kind === "city" || item.scope.kind === "state" ? seasons.get(item.scope.state ?? "") : undefined;
    const card = season?.length ? { ...item, season } : item;
    if (card.kind === "daily" && card.placeId && wishlist.ids.includes(card.placeId))
      return [card, { ...card, kind: "saved" as const, action: { ...card.action, label: "Reopen " + card.title } }];
    return [card];
  });
  if (challenge) cards.push(challenge);
  if (forYou && prefs.memories && memory) cards.push(memoryCard(memory));

  const suggested = rankFeed(cards, {
    view: filters.view, day, hour, revision, city: cityName, state: stateName,
    regionStates: national && stateName ? [stateName] : regionStates,
    origin, radiusKm: filters.radiusKm, dates,
    category: filters.category, savedOnly: filters.savedOnly, interests: prefs.interests,
    feedback: { ...prefs.feedback, interactions: prefs.day?.interactions ?? prefs.feedback.interactions },
    saved: wishlist.ids, savedTopics: current?.saveTopics ?? [], rain: current?.rain, trip,
  });
  const deckKey = JSON.stringify([key, revision, filters.category, prefs.interests, prefs.memories]);
  useEffect(() => {
    if (!current || deck?.key === deckKey) return;
    setDeck({ key: deckKey, positions: new Map(suggested.map(({ card }, index) => [cardKey(card), index])) });
  }, [current, deck?.key, deckKey, suggested]);
  // Preserve the order the traveller saw when later sources or a destination
  // save return. Explicit filters, refresh and the next day start a new deck.
  const ranked = deck?.key === deckKey ? [...suggested].sort((a, b) =>
    (deck.positions.get(cardKey(a.card)) ?? Infinity) - (deck.positions.get(cardKey(b.card)) ?? Infinity)) : suggested;
  const visible = ranked.slice(0, page);

  function changeFilters(patch: Partial<Filters>) {
    setPage(PAGE_SIZE);
    update(value => ({ ...value, filters: { ...value.filters, ...patch } }));
  }
  function switchView(view: ViewName) {
    setLocationAlert(undefined);
    changeFilters({ view, category: undefined, state: undefined, region: undefined });
  }
  function chooseCity(next?: SelectedCity) {
    locationRequest.current += 1;
    setLocating(false);
    setGPS(undefined);
    setLocationAlert(undefined);
    setSheet(undefined);
    setPage(PAGE_SIZE);
    update(value => {
      const nextPrefs = rememberCity(value, next);
      return { ...nextPrefs, filters: { ...nextPrefs.filters, view: next ? value.filters.view === "India" ?
        "For you" : value.filters.view : "India" } };
    });
  }
  async function nearMe() {
    if (locating) return;
    setSheet(undefined);
    setLocating(true);
    setLocationAlert(undefined);
    const attempt = ++locationRequest.current;
    try {
      const result = await readNearbyLocation();
      if (attempt !== locationRequest.current) return;
      if (result.kind === "denied") {
        setLocationAlert({ message: result.canAskAgain
          ? "Location wasn’t shared. Choose a city or try Near me again."
          : "Location is blocked. Allow it in your app or browser settings, or choose a city.", settings: !result.canAskAgain });
        return;
      }
      if (city) {
        setLocationAlert({ message: "Your city is selected. Clear it to use your current location." });
        return;
      }
      setGPS(result.point);
      changeFilters({ view: filters.view === "Weekend" ? "Weekend" : "Nearby" });
    } catch {
      if (attempt === locationRequest.current) setLocationAlert({ message: "Location couldn’t be found. Try again or choose a city." });
    } finally {
      if (attempt === locationRequest.current) setLocating(false);
    }
  }
  function refresh() {
    const now = indiaTime(new Date());
    update(value => ({ ...value, day: { date: now.day, hour: now.hour,
      revision: value.day?.date === now.day ? value.day.revision + 1 : 0, interactions: value.feedback.interactions } }));
    setPage(PAGE_SIZE);
    feedSources.clear();
    scroll.current?.scrollTo({ y: 0, animated: false });
    feed.refetch();
  }
  function open(card: FeedCard) {
    if (!card.action.href) return;
    if (card.topics.length && card.scope.kind !== "private") {
      update(value => {
        const interactions = { ...value.feedback.interactions };
        for (const topic of card.topics) interactions[topic] = Math.min(5, (interactions[topic] ?? 0) + 1);
        return { ...value, feedback: { ...value.feedback, interactions } };
      });
    }
    router.push(card.action.href);
  }
  async function run(action: () => Promise<void> | void) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    try { await action(); }
    catch { setNotice({ message: "That change couldn’t be saved. Try again.", alert: true }); }
    finally { actionPending.current = false; setBusy(false); }
  }
  function save(card: FeedCard) {
    const id = card.placeId;
    if (!id || wishlist.busy) return;
    void run(async () => {
      const wasSaved = wishlistIds.current.includes(id);
      await toggleWishlist(id);
      setNotice({ message: wasSaved ? "Removed from Saved." : "Saved on this device.", undo: async () => {
        if (wishlistIds.current.includes(id) !== wasSaved) await toggleWishlist(id);
      } });
    });
  }
  function hide(card: FeedCard) {
    const id = cardKey(card);
    update(value => ({ ...value, feedback: { ...value.feedback, hidden: [...value.feedback.hidden, id].slice(-500) } }));
    setNotice({ message: "Suggestion hidden.", undo: () => update(value => ({
      ...value, feedback: { ...value.feedback, hidden: value.feedback.hidden.filter(key => key !== id) },
    })) });
  }
  function visit(card: FeedCard) {
    const id = card.placeId;
    if (!id) return;
    const area = card.scope.kind === "city" || card.scope.kind === "state" ? card.scope.state : undefined;
    const place = { id, name: card.title, region: area ?? scopeLabel(card.scope) };
    void run(async () => {
      const existed = (await loadManualVisits()).some(item => item.id === id);
      await saveManualVisit(place);
      update(value => ({ ...value, feedback: { ...value.feedback, visited: [...value.feedback.visited, id].slice(-500) } }));
      setNotice({ message: "Recorded as a manual visit.", undo: async () => {
        if (!existed) await saveManualVisit(place, true);
        update(value => ({ ...value, feedback: { ...value.feedback, visited: value.feedback.visited.filter(key => key !== id) } }));
      } });
    });
  }
  function renderCard(item: RankedCard, hero = false) {
    const { card } = item;
    return <ExploreCard key={cardKey(card)} item={item} dates={dates ?? weekendDates(day)} hero={hero}
      saved={!!card.placeId && wishlist.ids.includes(card.placeId)} busy={busy || wishlist.busy}
      open={() => open(card)} save={card.placeId && wishlist.loaded && !wishlist.error ? () => save(card) : undefined}
      hide={() => hide(card)} visit={card.placeId ? () => visit(card) : undefined} />;
  }

  const search = () => router.push({ pathname: "/search", params: { q: query.trim() } });
  const contextName = city?.name ?? (gps ? gpsCity?.name ?? "Near me" : "All India");
  const setupLocation = (nearby || weekend) && !origin;
  const visibleMap = nearby && filters.map && !setupLocation;
  const hasHero = !!visible[0]?.card.media && !nearby && !weekend;
  const map = <ExploreMap items={visible} focus={key} />;
  const categories = <>

      {(["Food", "History", "Events"] as const).map(category => <Chip key={category} title={category}
        selected={filters.category === category}
        onPress={() => {
          if (category === "Events") router.push({ pathname: "/festivals", params: { state: stateName } });
          else if (nearby || weekend) router.push(category === "Food"
            ? (stateName ? { pathname: "/food", params: { state: stateName } } : "/food")
            : (stateName ? { pathname: "/history", params: { state: stateName } } : "/history"));
          else changeFilters({ category: filters.category === category ? undefined : category });
        }} />)}
      <Chip title={t("screenMore")} onPress={() => setSheet("More")} />
  </>;
  const shortcuts = <View style={{ gap: 8 }}>
    {wide ? <View style={styles.shortcuts}>{categories}</View> : <Strip label={t("screenDiscoveryCategories")}>{categories}</Strip>}
    <View style={styles.shortcuts}>
      <Chip title={t("screenMap")} onPress={() => router.push({ pathname: "/map", params: { selected: stateName, city: cityName } })} />
      <Chip title={t("screenStates")} onPress={() => router.push("/states")} />
      {!!cityName && <Chip title={t("screenPlaceHub")} onPress={() => router.push({ pathname: "/place-hub", params: { city: cityName, destination: stateName } })} />}
      <Chip title={t("screenAskBharat")} onPress={() => router.push(cityName ? { pathname: "/ask-bharat", params: { city: cityName } } : "/ask-bharat")} />
      <Chip title={t("screenShortOutings")} onPress={() => router.push({
        pathname: "/outings",
        params: {
          ...(cityName ? { city: cityName } : {}),
          ...(stateName ? { state: stateName } : {}),
          ...(weekend ? { duration: "weekend" } : {}),
          ...(current?.rain ? { rain: "1" } : {}),
        },
      })} />
      <Chip title={t("screenTrails")} onPress={() => router.push({
        pathname: "/trails",
        params: { ...(cityName ? { city: cityName } : {}), ...(stateName ? { state: stateName } : {}) },
      })} />
    </View>
  </View>;
  const regionButton = national && <View style={s.row}>
    <Chip title={filters.state ?? filters.region ?? "States and regions"} onPress={() => setSheet("States and regions")} />
    {!!(filters.state || filters.region) && <Chip title={t("screenClearRegion")} onPress={() => changeFilters({ state: undefined, region: undefined })} />}
  </View>;
  const controls = <>
    {(nearby || weekend) && <View style={{ gap: 8 }}>
      {setupLocation ? <>
        <Text style={s.body}>{city ? t("screenThisCityIsMissingAMapLocation") : t("screenChooseACityOrUseYourLocation")}</Text>
        <View style={s.row}>
          <Chip title={t("screenChooseCity")} onPress={() => setSheet("Choose city")} />
          <Action title={t("screenNearMe")} onPress={() => void nearMe()} loading={locating} />
        </View>
      </> : <>
        <Text style={s.secondary}>Distances from {city?.name ? city.name + " centre" : t("screenYourCurrentLocation")}.</Text>
        <RadiusPicker radius={filters.radiusKm} change={radiusKm => changeFilters({ radiusKm })} />
        {nearby && <View style={s.row}>
          <Chip title={t("screenList")} selected={!filters.map} onPress={() => changeFilters({ map: false })} />
          <Chip title={t("screenNearbyMap")} selected={filters.map} onPress={() => changeFilters({ map: true })} />
        </View>}
      </>}
    </View>}
    {regionButton}
  </>;
  const alert = locationAlert && <View style={s.feedbackCopy}>
    <Text accessibilityRole="alert" style={s.body}>{locationAlert.message}</Text>
    <View style={s.row}>
      <Chip title={t("screenChooseCity")} onPress={() => setSheet("Choose city")} />
      {locationAlert.settings && Platform.OS !== "web" &&
        <Chip title={t("screenOpenAppSettings")} onPress={() => void Linking.openSettings().catch(() => setLocationAlert({ message: "Open your device’s settings to allow location." }))} />}
      {city && <Chip title={t("screenClearCity")} onPress={() => chooseCity()} />}
    </View>
  </View>;

  return <SafeAreaView edges={["top", "left", "right"]} style={[s.screen, { direction }]}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={[styles.screen, wide && styles.wide]}>
      <View style={styles.toolbar}>
        <PressableScale style={styles.location} accessibilityLabel={"Explore location: " + contextName} onPress={() => setSheet("Choose city")}>
          <MapPin size={20} color={G.action} />
          <Text style={styles.locationName}>{contextName}</Text>
          <ChevronDown size={15} color={G.action} />
        </PressableScale>
        <View style={styles.headerIcons}>
          <Chip label={t("screenOpenSavedPlaces")} icon={<Heart size={20} color={G.action} />} onPress={() => router.push("/wishlist")} />
          <Chip label={t("screenOpenProfile")} icon={<UserRound size={20} color={G.action} />} onPress={() => router.push("/profile")} />
        </View>
      </View>
      <View accessibilityRole="search" style={styles.search}>
        <View style={styles.searchField}>
          <SearchField value={query} change={setQuery} label={t("screenSearchIndia")} placeholder={t("screenSearchIndia")} submit={search} />
        </View>
        <Chip label={t("screenSearch")} icon={<Search size={20} color={G.action} />} onPress={search} />
      </View>
      <Strip label={t("screenExploreViews")}>{VIEWS.map(view => <Chip key={view} title={view === "India" ? view : t(viewLabels[view])} selected={filters.view === view} onPress={() => switchView(view)} />)}</Strip>
      <Strip label={t("screenExploreFilters")}>
        <Chip title={t("screenToday")} selected={filters.date === "Today"} onPress={() => changeFilters({ date: filters.date === "Today" ? "Any date" : "Today" })} />
        <Chip title={t("screenDateRange")} selected={filters.date === "Date range"} onPress={() => setSheet("Date range")} />
        <Chip title={t("saved")} selected={filters.savedOnly} onPress={() => changeFilters({ savedOnly: !filters.savedOnly })} />
        {!!filters.category && <Chip title={"Clear " + filters.category} onPress={() => changeFilters({ category: undefined })} />}
        {filters.date === "Date range" && <Chip title={t("screenClearDates")} onPress={() => changeFilters({ date: "Any date" })} />}
      </Strip>
      {dates && <DateSummary dates={dates} />}
      {alert}
      <View style={[styles.columns, wide && { flexDirection: "row" }]}>
        <View style={styles.feed}>
          {!wide && controls}
          {!wide && visibleMap && map}
          {hasHero && renderCard(visible[0], true)}
          {!wide && shortcuts}
          {ready && filters.view === "For you" && !filters.savedOnly && !filters.category &&
            (filters.date === "Any date" || filters.date === "Today") &&
            <DailyDiscovery key={JSON.stringify([cityName, stateName])} city={cityName} state={stateName} day={day} />}
          {ready && !setupLocation && (!visible.length || current?.failed) && <QueryFeedback
            loading={feed.loading || !wishlist.loaded} error={feed.error ?? (current?.failed ? new Error("Explore catalog unavailable") : null)}
            retry={feed.refetch} empty={!visible.length ? filters.savedOnly ? t("screenNoSavedPlacesMatchTheseFilters") :
              nearby ? t("screenNoNearbyPlacesInThisRadiusTry") :
              weekend ? t("screenNoOutingsMatchThisRadiusAndDate") : t("screenNoSuggestionsMatchTheseFilters") : undefined} />}
          {wishlist.error && <View style={{ gap: 4 }}>
            <Text accessibilityRole="alert" style={s.secondary}>{wishlist.error}</Text>
            <Action title={t("screenRetrySavedPlaces")} onPress={() => void retryWishlist()} />
          </View>}
          {!ready && <QueryFeedback loading error={null} retry={retry} />}
          {visibleMap ? <View style={{ gap: 6 }}>
            {visible.map(({ card, km }, index) => <Action key={cardKey(card)} title={`${index + 1}. ${card.title}${km === undefined ? "" : " · " + km.toFixed(1) + " km"}`} onPress={() => open(card)} />)}
          </View> : visible.slice(hasHero ? 1 : 0).map(item => renderCard(item))}
          {ranked.length > page && <Action title={t("screenLoadMoreDiscoveries")} onPress={() => setPage(value => value + PAGE_SIZE)} />}
          <View style={s.row}>
            <Action title={t("screenRefreshSuggestions")} onPress={refresh} loading={feed.loading} />
            <Action title={t("screenFeedPreferences")} onPress={() => setSheet("Feed preferences")} />
          </View>
          {error && <View style={{ gap: 4 }}><Text accessibilityRole="alert" style={s.secondary}>{error}</Text>
            <Action title={t("screenRetryPreferences")} onPress={retry} /></View>}
        </View>
        {wide && <View style={styles.rail}>
          <Text accessibilityRole="header" style={s.heading}>{nearby ? t("screenNearby") : weekend ? t("screenWeekend") : t("screenExploreByInterest")}</Text>
          {shortcuts}
          {controls}
          {visibleMap && map}
          {!nearby && !weekend && !national && <Action title={t("screenExploreNearby")} onPress={() => switchView("Nearby")} />}
        </View>}
      </View>
    </ScrollView>
    {notice && <View style={styles.notice} accessibilityLiveRegion="polite">
      <Text accessibilityRole={notice.alert ? "alert" : undefined} style={s.body}>{notice.message}</Text>
      {notice.undo && <Chip title={t("screenUndo")} onPress={() => void run(async () => { await notice.undo?.(); setNotice(undefined); })} />}
      <Chip title={t("screenDismiss")} onPress={() => setNotice(undefined)} />
    </View>}
    {sheet && <ExploreSheet title={t(sheetLabels[sheet])} close={() => setSheet(undefined)}>
      {sheet === "Choose city" && <CityPicker cities={cities.data ?? []} recent={prefs.recent}
        choose={chooseCity} near={() => void nearMe()} loadingGPS={locating} loading={cities.loading} error={cities.error} retry={cities.refetch} />}
      {sheet === "Date range" && <DatePicker dates={filters.range ?? dates ?? { start: day, end: day }}
        apply={range => { changeFilters({ range, date: "Date range" }); setSheet(undefined); }} />}
      {sheet === "More" && <Directory city={cityName} state={stateName} close={() => setSheet(undefined)} weekend={() => switchView("Weekend")} />}
      {sheet === "States and regions" && <>
        <QueryFeedback loading={states.loading} error={states.error} retry={states.refetch} />
        <RegionsPicker states={directory} filters={filters} change={patch => { changeFilters(patch); setSheet(undefined); }} />
      </>}
      {sheet === "Feed preferences" && <>
        <Text style={s.body}>{t("screenInterests")}</Text>
        <View style={s.row}>{TOPICS.map(topic => <Chip key={topic} title={t(topicLabels[topic])} selected={prefs.interests.includes(topic)}
          onPress={() => update(value => ({ ...value, interests: value.interests.includes(topic) ?
            value.interests.filter(item => item !== topic) : [...value.interests, topic] }))} />)}</View>
        <Chip title={t("screenShowAPrivateMemoryOnThisDevice")} selected={prefs.memories}
          onPress={() => update(value => ({ ...value, memories: !value.memories }))} />
        <Action title={t("screenResetFeedPreferences")} onPress={() => {
          update(value => ({ ...value, interests: [], feedback: EMPTY_FEEDBACK, memories: false,
            day: value.day && { ...value.day, interactions: {} },
            filters: { ...DEFAULT_FILTERS, view: value.filters.view } }));
          setPage(PAGE_SIZE);
          setSheet(undefined);
          setNotice({ message: "Explore preferences reset.", undo: () => {
            update(value => ({ ...value, interests: prefs.interests, feedback: prefs.feedback,
              day: prefs.day, memories: prefs.memories, filters: prefs.filters }));
          } });
        }} />
      </>}
    </ExploreSheet>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { width: "100%", maxWidth: 660, alignSelf: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 28, gap: 8 },
  wide: { maxWidth: 1160, paddingHorizontal: 28, paddingTop: 12, gap: 12 },
  toolbar: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  location: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  locationName: { ...s.heading, flexShrink: 1, color: G.action },
  headerIcons: { flexDirection: "row", gap: 6 },
  search: { flexDirection: "row", alignItems: "center", gap: 6 },
  searchField: { flex: 1, minWidth: 0 },
  columns: { gap: 24, paddingTop: 2 },
  feed: { flex: 1, minWidth: 0, gap: 12 },
  rail: { width: 315, alignSelf: "flex-start", borderRadius: 18, padding: 14, gap: 12, backgroundColor: G.subtle },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  notice: { alignItems: "center", justifyContent: "center", flexDirection: "row", flexWrap: "wrap",
    paddingHorizontal: 12, paddingVertical: 6, gap: 8, borderTopWidth: 1, borderColor: G.line, backgroundColor: G.subtle },
});
