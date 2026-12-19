import { useRef, useState, type ReactNode } from "react";
import { Modal, ScrollView, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { useSuvidha } from "../../stores/suvidhaStore";
import { Action, QueryFeedback, guideStyles as s } from "../common/JourneyScreen";
import { TextInput } from "../common/EditorialControls";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import type { CatalogCity } from "../../services/contracts";
import type { CatalogState } from "../../services/endpoints/catalog";
import { displayDate, validRange, type DateRange } from "../../lib/explore/feed";
import { RADII, type Filters, type SelectedCity } from "../../lib/explore/preferences";

export function Chip({ title, onPress, selected, icon, label }: {
  title?: string; onPress: () => void; selected?: boolean; icon?: ReactNode; label?: string;
}) {
  return <PressableScale accessibilityLabel={label ?? title} accessibilityState={{ selected }}
    aria-pressed={selected} onPress={onPress} style={[styles.chip, selected && styles.active]}>
    {icon}
    {!!title && <Text style={[styles.chipText, selected && { color: G.inverse }]}>{title}</Text>}
  </PressableScale>;
}
export function Strip({ children, label }: { children: ReactNode; label: string }) {
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const overflow = width > 0 && contentWidth > width + 4;
  const visibleWidth = overflow ? width - 52 : width;
  const canScrollNext = offset + visibleWidth < contentWidth - 4;
  return <View style={styles.strip} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <ScrollView ref={scroll} horizontal accessibilityLabel={label} showsHorizontalScrollIndicator
      keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
      onContentSizeChange={setContentWidth}
      onScroll={event => setOffset(event.nativeEvent.contentOffset.x)} scrollEventThrottle={32}
      contentContainerStyle={{ gap: 8, paddingBottom: 4, paddingRight: 6, alignItems: "flex-start" }}>{children}</ScrollView>
    {overflow && <Chip label={label + (canScrollNext ? ": scroll forward" : ": return to start")}
      icon={canScrollNext ? <ChevronRight size={17} color={G.action} /> : <ChevronLeft size={17} color={G.action} />}
      onPress={() => scroll.current?.scrollTo({ x: canScrollNext ? offset + visibleWidth - 32 : 0, animated: false })} />}
  </View>;
}
export function ExploreSheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Modal visible transparent animationType="none" onRequestClose={close}>
    <View style={styles.scrim}>
      <View accessibilityViewIsModal style={styles.sheet}>
        <View style={styles.line}>
          <Text accessibilityRole="header" style={s.heading}>{title}</Text>
          <Chip icon={<X color={G.action} size={20} />} label={"Close " + title.toLowerCase()} onPress={close} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
          {children}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

export function SearchField({ value, change, label, placeholder, submit, autoFocus }: {
  value: string; change: (text: string) => void; label: string; placeholder?: string; submit?: () => void; autoFocus?: boolean;
}) {
  const { largeText } = useSuvidha();
  return <TextInput accessibilityLabel={label} style={[styles.input, largeText && { fontSize: 20, lineHeight: 28 }]} value={value} placeholder={placeholder}
    placeholderTextColor={G.secondary} autoFocus={autoFocus} onChangeText={change} onSubmitEditing={submit}
    returnKeyType={submit ? "search" : "done"} maxLength={100} />;
}

export function CityPicker({ cities, recent, choose, near, loadingGPS, loading, error, retry }: {
  cities: CatalogCity[]; recent: SelectedCity[]; choose: (city?: SelectedCity) => void;
  near: () => void; loadingGPS: boolean; loading: boolean; error: unknown; retry: () => void;
}) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = cities.filter(city => (city.name + " " + city.stateName).toLowerCase().includes(term));
  const row = (city: SelectedCity) => <DirectoryRow key={city.id}
    title={[city.name, city.stateName].filter(Boolean).join(" · ")} open={() => choose(city)} />;
  const [limit, setLimit] = useState(20);
  return <>
    <SearchField value={query} change={value => { setQuery(value); setLimit(20); }} label="Find a city" placeholder="City or state" />
    <View style={s.row}>
      <Action title="All India" onPress={() => choose()} />
      <Action title="Near me" onPress={near} loading={loadingGPS} />
    </View>
    {!term && !!recent.length && <View style={{ gap: 2 }}>
      <Text style={s.body} accessibilityRole="header">Recent cities</Text>
      {recent.map(row)}
    </View>}
    <QueryFeedback loading={loading} error={error} retry={retry}
      empty={!results.length && !loading && !error ? "No cities found. Check the spelling or try another city." : undefined} />
    {results.filter(city => term || !recent.some(saved => saved.id === city.id)).slice(0, limit).map(row)}
    {results.length > limit && <Action title="More cities" onPress={() => setLimit(limit + 20)} />}
  </>;
}

const DIRECTORY: readonly { title: string; href: Href; keywords?: string }[] = [
  { title: "States & territories", href: "/states", keywords: "india regions list" },
  { title: "India map", href: "/map", keywords: "states regions navigation" },
  { title: "Food & recipes", href: "/food", keywords: "dishes taste" },
  { title: "Festivals & calendar", href: "/festivals", keywords: "events dates celebrations" },
  { title: "A Journey Through Time", href: "/history", keywords: "history timeline" },
  { title: "Then and now", href: "/monument-time", keywords: "history comparison taj" },
  { title: "State stories", href: "/story", keywords: "history local knowledge" },
  { title: "Landmark films", href: "/videos", keywords: "place videos india in 60 seconds" },
  { title: "Landmark photographs", href: "/cinema", keywords: "cinema photographs stills" },
  { title: "Ask Bharat", href: "/ask-bharat", keywords: "local knowledge culture question" },
  { title: "Threads of India", href: "/feature/wardrobe", keywords: "garments textiles clothing" },
  { title: "Traditional attire", href: "/feature/try-on", keywords: "garments try on" },
  { title: "Nearby stays & food", href: "/listings", keywords: "hotels restaurants" },
  { title: "Short outings & moods", href: "/outings", keywords: "outings mood two hours weekend overlooked budget" },
  { title: "Aaroh Trails", href: "/trails", keywords: "trails heritage food walks cinema architecture textiles markets" },
  { title: "Saved places", href: "/wishlist", keywords: "wishlist collections" },
  { title: "Cultural Passport", href: "/passport", keywords: "challenge badges visits" },
  { title: "Safarnama", href: "/feature/safarnama", keywords: "journal travel memories" },
  { title: "Translate", href: "/(tabs)/translate", keywords: "phrasebook language" },
  { title: "Weather", href: "/weather", keywords: "forecast rain" },
  { title: "Offline regions", href: "/offline", keywords: "downloads" },
  { title: "Feature guide", href: "/showcase" },
];

export function DirectoryRow({ title, open }: { title: string; open: () => void }) {
  return <PressableScale onPress={open} style={[styles.line, { paddingHorizontal: 10, borderBottomWidth: 1, borderColor: G.line }]}>
    <Text style={s.body}>{title}</Text><ChevronRight color={G.action} size={18} />
  </PressableScale>;
}

export function Directory({ close, city, state, weekend }: { close: () => void; city?: string; state?: string; weekend: () => void }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = DIRECTORY.filter(item => (item.title + " " + (item.keywords ?? "")).toLowerCase().includes(term));
  const outing = "weekend escapes outings".includes(term);
  return <>
    <SearchField value={query} change={setQuery} label="Find a discovery category" placeholder="Search categories" />
    {outing && <DirectoryRow title="Weekend escapes" open={() => { close(); weekend(); }} />}
    {results.map(item => <DirectoryRow key={item.title} title={item.title} open={() => {
      close();
      if (item.href === "/listings" && city) router.push({ pathname: "/listings", params: { city } });
      else if (item.href === "/trails" && (city || state)) {
        router.push({
          pathname: "/trails",
          params: { ...(city ? { city } : {}), ...(state ? { state } : {}) },
        });
      } else if (item.href === "/festivals" && state) {
        router.push({ pathname: "/festivals", params: { state } });
      } else if (item.href === "/outings" && (city || state)) {
        router.push({
          pathname: "/outings",
          params: { ...(city ? { city } : {}), ...(state ? { state } : {}) },
        });
      } else if (item.href === "/food" && state) router.push({ pathname: "/food", params: { state } });
      else if (item.href === "/ask-bharat" && city) router.push({ pathname: "/ask-bharat", params: { city } });
      else if ((item.href === "/feature/wardrobe" || item.href === "/feature/try-on") && (state || city)) {
        router.push({
          pathname: "/feature/[id]",
          params: {
            id: item.href === "/feature/try-on" ? "try-on" : "wardrobe",
            ...(state ? { state } : {}),
            ...(city ? { city } : {}),
          },
        });
      } else if ((item.href === "/history" || item.href === "/story" || item.href === "/videos") && state) {
        router.push({ pathname: item.href, params: { state } });
      } else router.push(item.href);
    }} />)}
    {!results.length && !outing && <Text accessibilityLiveRegion="polite" style={s.secondary}>No matching categories.</Text>}
  </>;
}

export function DatePicker({ dates, apply }: { dates: DateRange; apply: (dates: DateRange) => void }) {
  const [start, setStart] = useState(dates.start);
  const [end, setEnd] = useState(dates.end);
  const [error, setError] = useState(false);
  return <>
    <Text style={s.secondary}>Use YYYY-MM-DD. Dates follow India Standard Time.</Text>
    <Text style={s.body}>Start date</Text>
    <SearchField value={start} change={setStart} label="Start date" />
    <Text style={s.body}>End date</Text>
    <SearchField value={end} change={setEnd} label="End date" />
    {error && <Text accessibilityRole="alert" style={s.body}>Enter valid dates with the end on or after the start.</Text>}
    <Action title="Apply dates" variant="primary" onPress={() => {
      const range = { start: start.trim(), end: end.trim() };
      if (validRange(range)) apply(range);
      else setError(true);
    }} />
  </>;
}

export function DateSummary({ dates }: { dates: DateRange }) {
  return <Text style={s.secondary}>{displayDate(dates.start)}{dates.end !== dates.start ? " – " + displayDate(dates.end) : ""} · India time</Text>;
}

export function RadiusPicker({ radius, change }: { radius: number; change: (radiusKm: number) => void }) {
  return <View style={{ gap: 4 }}>
    <Text style={s.body}>Radius</Text>
    <View style={s.row}>{RADII.map(km => <Chip key={km} title={km + " km"} selected={radius === km} onPress={() => change(km)} />)}</View>
  </View>;
}

export function RegionsPicker({ states, filters, change }: {
  states: CatalogState[]; filters: Filters; change: (patch: Partial<Filters>) => void;
}) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const regions = [...new Set(states.flatMap(state => state.region ?? []))].sort();
  return <>
    <SearchField value={query} change={setQuery} label="Find a state or region" placeholder="State or region" />
    <Chip title="All regions" selected={!filters.state && !filters.region} onPress={() => change({ state: undefined, region: undefined })} />
    <View style={s.row}>{regions.filter(region => region.toLowerCase().includes(term)).map(region =>
      <Chip key={region} title={region} selected={filters.region === region} onPress={() => change({ region, state: undefined })} />)}</View>
    {[...states].sort((a, b) => a.name.localeCompare(b.name)).filter(state => state.name.toLowerCase().includes(term)).map(state =>
      <Chip key={state.id} title={state.name} selected={filters.state === state.name} onPress={() => change({ state: state.name, region: undefined })} />)}
  </>;
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  chip: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", minWidth: 48,
    minHeight: 48, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 24, borderWidth: 1,
    borderColor: G.edge, backgroundColor: G.surface, maxWidth: "100%" },
  active: { backgroundColor: G.action, borderColor: G.action },
  chipText: { ...typeStyles.action, color: G.action, flexShrink: 1 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, gap: 8 },
  input: { ...typeStyles.body, fontSize: 16, minHeight: 48, paddingVertical: 10, flexGrow: 1, minWidth: 0 },
  scrim: { flex: 1, justifyContent: "center", alignItems: "center", padding: 12, backgroundColor: "rgba(24,46,48,0.55)" },
  sheet: { width: "100%", maxWidth: 560, maxHeight: "88%", padding: 16, gap: 12, borderRadius: 20, backgroundColor: G.canvas },
});
