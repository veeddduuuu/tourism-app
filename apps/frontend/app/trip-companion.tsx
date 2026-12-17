import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { BookOpen, Check, ChevronRight, CirclePlus, Compass, Fuel, Landmark, LocateFixed, MapPin, Navigation, Wallet } from 'lucide-react-native';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { NEARBY_CATEGORIES, NEARBY_RADIUS_KM, distanceKm, validCoordinates } from '@aaroh/shared';
import type { NearbyCategory, NearbyServices } from '@aaroh/shared';
import JourneyScreen, { Action } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { openVisitMemory } from '../components/passport/PassportAlbum';
import { TripMap } from '../components/trip/TripMap';
import type { MapMarker } from '../components/trip/tripMapModel';
import { EDITORIAL as E } from '../constants/colors';
import { CURATED_BY_ID } from '../constants/curatedMedia';
import { FONT_FAMILY as F } from '../constants/typography';
import { useApiQuery } from '../hooks/useApiQuery';
import { useTripVisits } from '../hooks/useTripVisits';
import { saveManualVisit } from '../lib/memoryStorage';
import { arrivalCandidate, currentFix, indiaDate, mapsDirections, mapsSearch, tripStops, type TripStop } from '../lib/tripCompanion';
import { useTripTracking } from '../providers/TripTrackingProvider';
import type { TripPlan } from '../services/contracts';
import { getPlaces } from '../services/endpoints/places';
import { apiPost } from '../services/http';
import { useAppStore } from '../stores/appStore';

const CATEGORIES = {
  hospital: { title: 'Hospitals', icon: CirclePlus, tint: E.coral },
  bank: { title: 'Banks', icon: Landmark, tint: E.teal },
  atm: { title: 'ATMs', icon: Wallet, tint: E.marigold },
  fuel: { title: 'Petrol pumps', icon: Fuel, tint: '#E7D9FF' },
};
const TRACKING_STATUS = {
  waiting: 'Finding your location…',
  live: 'Location active',
  paused: 'Location paused while Aaroh is away',
  denied: 'Location access is blocked. Allow location in your device or browser settings.',
  unavailable: 'Couldn’t get a location fix. Check that location services are on and try again.',
};

export default function TripCompanionScreen() {
  const { day, trip } = useLocalSearchParams<{ day?: string; trip?: string }>();
  const active = useAppStore((s) => s.activePlan);
  const saved = useAppStore((s) => s.savedPlan);
  const plan = [active, saved].find((item) => item && (!trip || item.trip_id === trip));
  if (!plan?.itinerary.days.length) return <JourneyScreen title="Trip Companion" intro="Open an itinerary to see your stops and start location tracking.">
    <Action title="My Trips" variant="primary" onPress={() => router.navigate('/trips')} />
  </JourneyScreen>;
  return <Companion key={plan.trip_id} plan={plan} initialDay={day} />;
}

function Companion({ plan, initialDay }: { plan: TripPlan; initialDay?: string }) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 420;
  const wide = width / fontScale >= 960;
  const { tripId, fix, signal, busy, canAskAgain, start, end } = useTripTracking();
  const running = tripId === plan.trip_id;
  const days = plan.itinerary.days;
  const [date, setDate] = useState(initialDay ?? indiaDate());
  const day = days.find((item) => item.date === date) ?? days[0];
  const index = days.indexOf(day);
  const ordered = useMemo(() => tripStops(day), [day]);
  const ids = useMemo(() => [...new Set(ordered.flatMap((stop) => stop.placeId ? [stop.placeId] : []))], [ordered]);
  const catalog = useApiQuery(async (abort) => {
    if (!ids.length) return [];
    const batches = [];
    for (let i = 0; i < ids.length; i += 25) {
      const batch = ids.slice(i, i + 25);
      batches.push(getPlaces({ ids: batch.join(','), limit: batch.length }, abort));
    }
    return (await Promise.all(batches)).flatMap(({ items }) => items);
  }, [ids]);
  const stops = useMemo(() => ordered.map((stop) => {
    const place = catalog.data?.find(({ id }) => id === stop.placeId);
    return !stop.point && place && validCoordinates(place) ? { ...stop, point: { lat: place.lat, lng: place.lng } } : stop;
  }), [catalog.data, ordered]);

  const progress = useTripVisits(plan.trip_id);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now);
  const [category, setCategory] = useState<NearbyCategory | null>(null);
  const categoryLabel = category === 'atm' ? 'ATMs' : category ? CATEGORIES[category].title.toLowerCase() : '';
  const [results, setResults] = useState<NearbyServices | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [stampError, setStampError] = useState<TripStop | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(tick);
  }, [running]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (running && signal === 'live') return;
    request.current?.abort();
    setResults(null);
    setLoading(false);
  }, [running, signal]);
  const gps = running && currentFix(fix, Math.max(now, fix?.timestamp ?? 0)) ? fix : null;
  const pendingStops = stops.filter((stop) => !Object.hasOwn(progress.visits, stop.key));
  const next = pendingStops[0];
  const arrival = progress.ready && arrivalCandidate(pendingStops.filter((stop) => !dismissed.includes(stop.key)), gps);
  const arrivalPhoto = arrival && arrival.placeId ? CURATED_BY_ID.get(arrival.placeId)?.image : undefined;
  const visibleServices = useMemo(() => showAll ? results?.items ?? [] : results?.items.slice(0, 3) ?? [], [results, showAll]);

  const markers = useMemo<MapMarker[]>(() => [
    ...stops.flatMap((stop, i): MapMarker[] => stop.point ? [{
      ...stop.point, id: stop.key, label: String(i + 1), color: '#26376C', kind: 'stop',
    }] : []),
    ...visibleServices.map((item): MapMarker => ({
      ...item, id: item.id, label: '•', color: '#A33B32', kind: 'service',
    })),
    ...(gps ? [{ ...gps, id: 'current', label: '●', color: '#087061', kind: 'current' as const }] : []),
  ], [gps, visibleServices, stops]);

  async function lookup(kind: NearbyCategory) {
    request.current?.abort();
    setCategory(kind);
    setShowAll(false);
    setResults(null);
    setNearbyError(false);
    setLoading(false);
    if (!currentFix(gps)) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const { lat, lng } = gps;
      const result = await apiPost<NearbyServices>('/trip-companion/nearby', { category: kind, lat, lng }, { signal: controller.signal, timeoutMs: 14_000 });
      if (!controller.signal.aborted) setResults(result);
    } catch {
      if (!controller.signal.aborted) setNearbyError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  const open = (url: string) => {
    setLinkError(false);
    void Linking.openURL(url).catch(() => setLinkError(true));
  };
  const stampPassport = async (stop: TripStop) => {
    if (!stop.placeId) return true;
    const region = catalog.data?.find((place) => place.id === stop.placeId)?.stateName || 'Region not listed';
    try {
      await saveManualVisit({ id: stop.placeId, name: stop.name.slice(0, 200), region });
      setStampError(null);
      return true;
    } catch {
      setStampError(stop);
      return false;
    }
  };
  const record = async (stop: TripStop, memory: boolean) => {
    const stamp = new Date().toISOString();
    if (!await progress.save(stop.key, stamp)) return;
    await stampPassport(stop);
    if (memory) openVisitMemory(stop.name, stamp, plan.trip_id);
  };
  const stopTracking = () => {
    end();
    setCategory(null);
    setNearbyError(false);
    setDismissed([]);
  };
  const mapPanel = <View style={styles.column}>
    <TripMap markers={markers} focus={`${day.date}:${gps ? 'live' : 'plan'}:${visibleServices.map(({ id }) => id).join(',')}`} />
    {!!catalog.error && <View style={styles.panel}><Text style={styles.copy}>Some stop locations are unavailable.</Text><Action title="Retry stop locations" onPress={catalog.refetch} /></View>}
  </View>;

  return <JourneyScreen title="Trip Companion" intro={`${plan.destination} · Follow your stops, find what’s nearby, and keep the moments that made the trip.`}>
    <View style={[styles.commandDeck, wide && styles.columnsWide]}>
    <View style={[styles.statusCard, wide && styles.statusWide]}>
      <View style={styles.statusTitle}>
        <LocateFixed size={23} color={E.marigold} />
        <Text style={styles.lightTitle} accessibilityRole="header">{running ? 'Trip in progress' : 'Start your trip'}</Text>
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.lightCopy}>
        {running
          ? gps ? `Location active${gps.accuracy !== null ? ` · accuracy about ${Math.ceil(gps.accuracy)} m` : ''}`
            : signal === 'live' ? 'Your fix is out of date. Refresh location to update the map.' : TRACKING_STATUS[signal]
          : 'Allow location to see yourself on the map, find services within 5 km, and get a memory prompt near a planned stop.'}
      </Text>
      <View style={styles.actions}>
        {!running && <Action variant="primary" title={busy ? 'Waiting for permission…' : 'Start trip'} disabled={busy} onPress={() => void start(plan.trip_id)} />}
        {running && !gps && signal !== 'waiting' && <Action variant="primary" title={busy ? 'Waiting for permission…' : 'Refresh location'} disabled={busy}
          onPress={() => void start(plan.trip_id)} />}
        {running && signal === 'denied' && !canAskAgain && Platform.OS !== 'web' &&
          <Action title="Open location settings" onPress={() => void Linking.openSettings().catch(() => setLinkError(true))} />}
        {running && <Action title="End trip" onPress={stopTracking} />}
      </View>
      <Text style={styles.privacy}>Tracking pauses when you leave Aaroh. Confirmed stops stay on this device. Nearby search sends your location only when you choose a service.</Text>
      {!!linkError && <Text accessibilityRole="alert" style={styles.lightCopy}>Couldn’t open the link. Try again or open Maps directly.</Text>}
    </View>

    <View style={[styles.dayStrip, wide && styles.dayWide]}>
      <Action title="Nearby stays" onPress={() => router.push({ pathname: "/listings", params: { city: day.city || plan.destination, kind: "hotels" } })} />
      <Action title="Nearby food" onPress={() => router.push({ pathname: "/listings", params: { city: day.city || plan.destination, kind: "restaurants" } })} />
      <View style={styles.statusTitle}><Compass size={21} color={E.marigold} /><Text accessibilityRole="header" style={styles.lightTitle}>Day {index + 1} · {day.city || plan.destination}</Text></View>
      <Text style={styles.lightCopy}>{day.date} · {stops.length - pendingStops.length} of {stops.length} stops visited</Text>
      {days.length > 1 && <View accessibilityRole="tablist" style={styles.actions}>{days.map((option, i) =>
        <PressableScale key={`${option.date}:${i}`} accessibilityRole="tab" accessibilityState={{ selected: option === day }}
          onPress={() => setDate(option.date)} style={[styles.tab, option === day && styles.tabSelected]}>
          <Text style={[styles.tabText, option === day && styles.tabActiveText]}>Day {i + 1}</Text>
        </PressableScale>)}</View>}
    </View>
    </View>

    {arrival && <View style={[styles.panel, styles.arrival]} accessibilityLiveRegion="polite">
      {arrivalPhoto && wide && <Image source={arrivalPhoto} contentFit="cover" style={styles.arrivalPhoto} />}
      <View style={styles.arrivalCopy}>
        <View style={styles.statusTitle}>
          {arrivalPhoto && !wide ? <Image source={arrivalPhoto} contentFit="cover" style={styles.arrivalThumb} /> : <BookOpen size={22} color={E.ink} />}
          <Text accessibilityRole="header" style={[styles.heading, styles.arrivalTitle]}>You’re near {arrival.name}</Text>
        </View>
        <Text style={styles.copy}>What would you like to remember from this stop?</Text>
        <View style={styles.actions}>
          <Action variant="primary" title="Record visit and write a memory" disabled={progress.saving} onPress={() => void record(arrival, true)} />
          <Action title="Dismiss memory prompt" onPress={() => setDismissed((value) => [...value, arrival.key])} />
        </View>
      </View>
    </View>}

    <View style={[styles.columns, wide && styles.columnsWide]}>
      {wide && mapPanel}
      <View style={styles.column}>
        <View style={styles.panel}>
          <Text accessibilityRole="header" style={styles.heading}>Find nearby</Text>
          <Text style={styles.copy}>Within {NEARBY_RADIUS_KM} km of your location, sorted by straight-line distance. Check hours before you set off.</Text>
          <View style={styles.categoryGrid}>
            {NEARBY_CATEGORIES.map((kind) => {
              const descriptor = CATEGORIES[kind];
              const Icon = descriptor.icon;
              return <PressableScale key={kind} onPress={() => void lookup(kind)} accessibilityState={{ selected: category === kind, busy: category === kind && loading }}
                style={[styles.category, compact && { flexBasis: "100%" }, { backgroundColor: descriptor.tint }, category === kind && styles.categorySelected]}>
                <Icon size={22} color={E.ink} /><Text style={styles.categoryLabel}>{descriptor.title}</Text>
              </PressableScale>;
            })}
          </View>
          {category && <View style={styles.resultList} accessibilityLiveRegion="polite">
            {loading && <View style={styles.statusTitle}><ActivityIndicator color={E.ink} /><Text style={styles.copy}>Looking for {categoryLabel} nearby…</Text></View>}
            {!gps && !loading && <Text style={styles.copy}>Start your trip and allow location for a 5 km search, or search directly in Maps.</Text>}
            {nearbyError && <><Text accessibilityRole="alert" style={styles.copy}>Nearby search is temporarily unavailable.</Text>
              {!!gps && <Action title="Retry nearby search" onPress={() => void lookup(category)} />}</>}
            {results?.items.length === 0 && <Text style={styles.copy}>OpenStreetMap has no matching listings within 5 km of that location.</Text>}
            {visibleServices.map((item, i) => <PressableScale key={item.id} style={[styles.result, compact && { flexDirection: "column", alignItems: "stretch" }, i === 0 && styles.nearest]}
              accessibilityLabel={`Get directions to ${item.name}, ${formatDistance(item.distanceKm)} away`}
              onPress={() => open(mapsDirections(item))}>
              <View style={styles.resultCopy}><Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.copy}>{[formatDistance(item.distanceKm), item.address].filter(Boolean).join(' · ')}</Text></View>
              <View style={[styles.resultAction, compact && { maxWidth: "100%", justifyContent: "flex-start" }]}><Navigation size={18} color={E.ink} /><Text style={styles.categoryLabel}>Directions</Text></View>
            </PressableScale>)}
            {results && results.items.length > 3 && <PressableScale style={styles.moreNearby} accessibilityState={{ expanded: showAll }}
              onPress={() => setShowAll((value) => !value)}>
              <Text style={styles.categoryLabel}>{showAll ? 'Show closest three' : `Show all ${results.items.length} results`}</Text>
              <ChevronRight size={17} color={E.ink} />
            </PressableScale>}
            {!!results?.items.length && <Text style={styles.copy}>Listings from © OpenStreetMap contributors</Text>}
            {!loading && <Action title={!gps ? `Find ${categoryLabel} in Maps` : 'Search more in Maps'}
              onPress={() => open(mapsSearch(`${CATEGORIES[category].title} near ${gps ? `${gps.lat.toFixed(4)},${gps.lng.toFixed(4)}` : day.city || plan.destination}`))} />}
          </View>}
        </View>
      </View>
      {!wide && mapPanel}
    </View>

    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>Your stops</Text>
      {next && <Text style={styles.copy}>Next up: {next.name}</Text>}
      {!stops.length && <Text style={styles.copy}>There are no named stops for this day.</Text>}
      {!!stops.length && !next && <Text style={styles.copy}>You’ve recorded all the stops for this day.</Text>}
      {!!progress.error && <><Text accessibilityRole="alert" style={styles.copy}>{progress.error}</Text>
        {!progress.ready && <Action title="Retry saved visits" onPress={progress.retry} />}</>}
      {stampError && <><Text accessibilityRole="alert" style={styles.copy}>This stop is recorded. Its Passport stamp couldn’t be saved.</Text>
        <Action title="Retry Passport stamp" onPress={() => void stampPassport(stampError)} /></>}
      {stops.map((stop, i) => {
        const visited = Object.hasOwn(progress.visits, stop.key) ? progress.visits[stop.key] : undefined;
        const placeId = stop.placeId;
        return <View key={stop.key} style={[styles.stop, stop.key === next?.key && styles.nextStop]}>
          <View style={styles.statusTitle}>
            <View style={[styles.stopNumber, visited && styles.stopVisited]}>{visited ? <Check size={19} color={E.ink} />
              : <Text style={styles.stopNumberText}>{i + 1}</Text>}</View>
            <View style={styles.resultCopy}><Text style={styles.resultName}>{stop.name}</Text>
              <Text style={styles.copy}>{visited ? 'Visit recorded' : gps && stop.point ? `${formatDistance(distanceKm(gps, stop.point))} away` : stop.placeId ? 'Planned stop' : 'Suggested stop'}</Text>
            </View>
          </View>
          <View style={styles.actions}>
            <PressableScale style={styles.direction} accessibilityLabel={`Directions to ${stop.name}`}
              onPress={() => open(mapsDirections(stop.point ?? `${stop.name}, ${day.city || plan.destination}`))}>
              <MapPin size={17} color={E.ink} /><Text style={styles.categoryLabel}>Directions</Text><ChevronRight size={16} color={E.ink} />
            </PressableScale>
            {placeId && <Action title="Place details" onPress={() => router.push({ pathname: '/destination/[id]', params: { id: placeId } })} />}
            {visited ? <Action title="Write a memory" onPress={() => openVisitMemory(stop.name, visited, plan.trip_id)} />
              : <Action title="Mark visited" disabled={!progress.ready || progress.saving} onPress={() => void record(stop, false)} />}
          </View>
        </View>;
      })}
      <Action title="Open Passport memories" onPress={() => router.push({ pathname: '/passport', params: { section: 'memories' } })} />
    </View>
  </JourneyScreen>;
}

function formatDistance(km: number) {
  const metres = Math.round(km * 1000);
  return metres < 1000 ? `${metres} m` : `${km.toFixed(1)} km`;
}

const styles = StyleSheet.create({
  commandDeck: { gap: 14 },
  statusCard: { backgroundColor: E.panel, borderRadius: 20, borderBottomWidth: 5, borderBottomColor: E.teal, padding: 18, gap: 12 },
  statusWide: { flex: 3, minWidth: 0 },
  statusTitle: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  lightTitle: { color: E.paper, fontFamily: F.displayBold, fontSize: 25, flexShrink: 1 },
  lightCopy: { color: E.paper, fontFamily: F.sans, fontSize: 15, flexShrink: 1 },
  privacy: { color: '#D5CEE2', fontFamily: F.sans, fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayStrip: { backgroundColor: E.ink, borderRadius: 16, borderWidth: 1, borderColor: '#716080', padding: 14, gap: 9 },
  dayWide: { flex: 2, alignSelf: 'stretch', justifyContent: 'center', minWidth: 0 },
  tab: { justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10, borderColor: '#9D88A2', borderWidth: 1 },
  tabSelected: { backgroundColor: E.marigold, borderColor: E.marigold },
  tabText: { color: E.paper, fontFamily: F.sansBold, fontSize: 14 },
  tabActiveText: { color: E.ink },
  columns: { gap: 14 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: 12 },
  panel: { padding: 15, borderRadius: 18, backgroundColor: E.card, borderWidth: 1, borderColor: E.border, gap: 11 },
  arrival: { flexDirection: 'row', alignItems: 'center', backgroundColor: E.teal, borderColor: '#269B88' },
  arrivalCopy: { flex: 1, minWidth: 0, gap: 8 },
  arrivalTitle: { flexShrink: 1 },
  arrivalPhoto: { width: 148, alignSelf: 'stretch', borderRadius: 11 },
  arrivalThumb: { width: 48, height: 48, borderRadius: 8 },
  heading: { color: E.ink, fontFamily: F.displayBold, fontSize: 25 },
  copy: { color: '#463B54', fontFamily: F.sans, fontSize: 14, flexShrink: 1 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: { flexGrow: 1, flexBasis: '44%', flexDirection: 'row', gap: 7, alignItems: 'center', borderWidth: 2, borderColor: 'transparent', borderRadius: 12, padding: 10, minHeight: 55 },
  categorySelected: { borderColor: E.ink },
  categoryLabel: { color: E.ink, fontFamily: F.sansBold, fontSize: 14, flexShrink: 1 },
  resultList: { gap: 7, paddingTop: 6 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: E.paper, borderRadius: 9, padding: 10 },
  nearest: { borderLeftWidth: 4, borderLeftColor: '#986247' },
  moreNearby: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  resultAction: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 4, maxWidth: '45%' },
  resultCopy: { flex: 1, gap: 3 },
  resultName: { color: E.ink, fontFamily: F.sansBold, fontSize: 16 },
  stop: { padding: 12, borderRadius: 13, backgroundColor: E.paper, gap: 9 },
  nextStop: { borderLeftWidth: 4, borderLeftColor: '#98513E' },
  stopNumber: { width: 33, height: 33, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: E.ink },
  stopVisited: { backgroundColor: E.teal },
  stopNumberText: { color: E.paper, fontFamily: F.sansBold, fontSize: 15 },
  direction: { padding: 9, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, backgroundColor: E.marigold },
});
