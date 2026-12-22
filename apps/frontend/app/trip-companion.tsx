import { useAppLanguage } from "../providers/AppLanguageProvider";
import TripExplore from '../components/trip/TripExplore';
import TripAlbum from '../components/trip/TripAlbum';
import BeforeYouGoBriefing from '../components/trip/BeforeYouGoBriefing';
import GuideCompanion from '../components/guide/GuideCompanion';
import { tripRecap } from '../lib/tripRecap';
import { loadMemories, loadManualVisits, saveManualVisit } from '../lib/memoryStorage';
import type { JournalEntry } from '../lib/journal';
import CulturalLens from '../components/trip/CulturalLens';
import DayAdvice from '../components/trip/DayAdvice';
import DayRouteEditor from '../components/trip/DayRouteEditor';
import { PlanningDesk, desk, DeskButton } from '../components/trip/PlanningDesk';
import { schedule, clockTime } from '../lib/daySchedule';
import { expenseTotals, formatINR, readExpenses } from '../lib/expenses';
import type { ManualVisit } from '../lib/manualPassport';
import { useAppAuth } from '../providers/authContext';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronRight, CirclePlus, Fuel, Landmark, Navigation, Wallet } from 'lucide-react-native';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { NEARBY_CATEGORIES, NEARBY_RADIUS_KM, validCoordinates } from '@aaroh/shared';
import type { NearbyCategory, NearbyServices } from '@aaroh/shared';
import JourneyScreen, { Action } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { openVisitMemory } from '../components/passport/PassportAlbum';
import { TripMap } from '../components/trip/TripMap';
import type { MapMarker } from '../components/trip/tripMapModel';
import { EDITORIAL as E, GUIDE as G } from '../constants/colors';
import { CURATED_BY_ID } from '../constants/curatedMedia';
import { FONT_FAMILY as F } from '../constants/typography';
import { useApiQuery } from '../hooks/useApiQuery';
import { useTripVisits } from '../hooks/useTripVisits';
import {
  arrivalCandidate,
  currentFix,
  indiaDate,
  mapsDirections,
  mapsSearch,
  tripStops,
  type TripStop,
} from '../lib/tripCompanion';
import { useTripTracking } from '../providers/TripTrackingProvider';
import type { TripPlan } from '../services/contracts';
import { getPlaces } from '../services/endpoints/places';
import { apiPost } from '../services/http';
import { appStore, useAppStore } from '../stores/appStore';

const CATEGORIES = {
  hospital: { title: 'Hospitals', icon: CirclePlus, tint: E.coral },
  bank: { title: 'Banks', icon: Landmark, tint: E.teal },
  atm: { title: 'ATMs', icon: Wallet, tint: E.marigold },
  fuel: { title: 'Petrol pumps', icon: Fuel, tint: '#E7D9FF' },
  pharmacy: { title: 'Pharmacies', icon: CirclePlus, tint: E.teal },
  police: { title: 'Police stations', icon: Landmark, tint: E.marigold },
  transit: { title: 'Transit', icon: Navigation, tint: E.teal },
};
const TRACKING_STATUS = {
  waiting: 'Finding your location…',
  live: 'Location active',
  paused: 'Location paused while Aaroh is away',
  denied: 'Location access is blocked. Allow location in your device or browser settings.',
  unavailable: 'Couldn’t get a location fix. Check that location services are on and try again.',
};

export default function TripCompanionScreen() {
  const { t } = useAppLanguage();
  const { day, trip } = useLocalSearchParams<{ day?: string; trip?: string }>();
  const { restored, journey } = useTripTracking();
  const active = useAppStore((s) => s.activePlan);
  const saved = useAppStore((s) => s.savedPlan);
  const plan = [active, saved].find((item) => item && (!trip || item.trip_id === trip));
  if (!restored) return <ActivityIndicator accessibilityLabel={t("screenRestoringTrip")} />;
  if (!plan?.itinerary.days.length)
    return (
      <JourneyScreen
        title={t("screenTripCompanion")}
        intro={t("screenOpenAnItineraryToSeeYourStops")}
      >
        <Action title={t("screenMyTrips2")} variant="primary" onPress={() => router.navigate('/trips')} />
      </JourneyScreen>
    );
  return (
    <Companion
      key={plan.trip_id}
      plan={plan}
      initialDay={day ?? (journey?.id === plan.trip_id ? journey.date : undefined)}
    />
  );
}

function Companion({ plan, initialDay }: { plan: TripPlan; initialDay?: string }) {
  const { t } = useAppLanguage();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 420;

  const { journey, remember, storageError, tripId, fix, signal, busy, canAskAgain, start, end } =
    useTripTracking();
  const running = tripId === plan.trip_id;
  const days = plan.itinerary.days;
  const [date, setDate] = useState(initialDay ?? indiaDate());
  const day = days.find((item) => item.date === date) ?? days[0];
  const index = days.indexOf(day);
  const ordered = useMemo(() => tripStops(day), [day]);
  const ids = useMemo(
    () => [...new Set(ordered.flatMap((stop) => (stop.placeId ? [stop.placeId] : [])))],
    [ordered],
  );
  const catalog = useApiQuery(
    async (abort) => {
      if (!ids.length) return [];
      const batches = [];
      for (let i = 0; i < ids.length; i += 25) {
        const batch = ids.slice(i, i + 25);
        batches.push(getPlaces({ ids: batch.join(','), limit: batch.length }, abort));
      }
      return (await Promise.all(batches)).flatMap(({ items }) => items);
    },
    [ids],
  );
  const stops = useMemo(
    () =>
      ordered.map((stop) => {
        const place = catalog.data?.find(({ id }) => id === stop.placeId);
        return !stop.point && place && validCoordinates(place)
          ? { ...stop, point: { lat: place.lat, lng: place.lng } }
          : stop;
      }),
    [catalog.data, ordered],
  );

  const progress = useTripVisits(plan.trip_id);
  const dismissed = journey?.id === plan.trip_id ? (journey.arrivals ?? []) : [];
  const [now, setNow] = useState(Date.now);
  const [category, setCategory] = useState<NearbyCategory | null>(null);
  const categoryLabel =
    category === 'atm' ? 'ATMs' : category ? CATEGORIES[category].title.toLowerCase() : '';
  const [results, setResults] = useState<NearbyServices | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [stampError, setStampError] = useState<TripStop | null>(null);
  const rainHint = useMemo(() => {
    const note = day.weather_note?.trim() ?? '';
    if (/rain|shower|storm|monsoon|wet/i.test(note)) return note;
    return 'Check indoor swaps if showers roll in.';
  }, [day.weather_note]);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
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
  const gps = running && signal === 'live' && currentFix(fix, Math.max(now, Date.now())) ? fix : null;
  const pendingStops = stops.filter((stop) => !Object.hasOwn(progress.visits, stop.key));
  const places = useMemo(() => new Map(catalog.data?.map((p) => [p.id, p])), [catalog.data]);
  const rows = schedule(plan, day, places, journey?.timings?.[day.date]);
  const next = pendingStops.find((stop) => rows.some((r) => r.stop.name === stop.name && !r.conflict));
  const today = day.date === indiaDate(now);
  const arrival =
    today &&
    progress.ready &&
    arrivalCandidate(
      pendingStops.filter((stop) => !dismissed.includes(stop.key)),
      gps,
    );
  const visibleServices = useMemo(
    () => (showAll ? (results?.items ?? []) : (results?.items.slice(0, 3) ?? [])),
    [results, showAll],
  );

  const markers = useMemo<MapMarker[]>(
    () => [
      ...stops.flatMap((stop, i): MapMarker[] =>
        stop.point
          ? [
              {
                ...stop.point,
                id: stop.key,
                label: String(i + 1),
                color: '#26376C',
                kind: 'stop',
              },
            ]
          : [],
      ),
      ...visibleServices.map((item): MapMarker => ({
        ...item,
        id: item.id,
        label: '•',
        color: '#A33B32',
        kind: 'service',
      })),
      ...(gps ? [{ ...gps, id: 'current', label: '●', color: '#087061', kind: 'current' as const }] : []),
    ],
    [gps, visibleServices, stops],
  );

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
      const result = await apiPost<NearbyServices>(
        '/trip-companion/nearby',
        { category: kind, lat, lng },
        { signal: controller.signal, timeoutMs: 14_000 },
      );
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
  const stampPassport = async (stop: TripStop, date: string) => {
    if (!stop.placeId) return true;
    const region = catalog.data?.find((place) => place.id === stop.placeId)?.stateName || 'Region not listed';
    try {
      setStamps(
        await saveManualVisit({ id: stop.placeId, name: stop.name.slice(0, 200), region }, false, {
          trip: scope,
          stop: stop.key,
          date,
        }),
      );
      setStampError(null);
      return true;
    } catch {
      setStampError(stop);
      return false;
    }
  };
  const record = async (stop: TripStop) => {
    const stamp = new Date().toISOString();
    if (!(await progress.save(stop.key, stamp))) return;
    setSelected(stop.key);
    if (pendingStops.length === 1) setMode('Evening');
    await stampPassport(stop, stamp);
  };
  const stopTracking = () => {
    end();
    setCategory(null);
    setNearbyError(false);
  };
  const mapPanel = (
    <View style={styles.column}>
      <TripMap
        markers={markers}
        focus={`${day.date}:${gps ? 'live' : 'plan'}:${visibleServices.map(({ id }) => id).join(',')}`}
      />
      {!!catalog.error && (
        <View style={styles.panel}>
          <Text style={styles.copy}>{t("screenSomeStopLocationsAreUnavailable")}</Text>
          <Action title={t("screenRetryStopLocations")} onPress={catalog.refetch} />
        </View>
      )}
    </View>
  );

  const { userId } = useAppAuth();
  const scope = JSON.stringify([userId ?? 'guest', plan.trip_id]);
  const focused = useIsFocused();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [memoryError, setMemoryError] = useState(false);
  const [stamps, setStamps] = useState<ManualVisit[]>([]);
  const [stampReadError, setStampReadError] = useState(false);
  useEffect(() => {
    let current = true;
    if (focused)
      void loadMemories()
        .then((items) => {
          if (current) {
            setEntries(items);
            setMemoryError(false);
          }
        })
        .catch(() => setMemoryError(true));
    if (focused)
      void loadManualVisits()
        .then((items) => {
          if (current) {
            setStamps(items);
            setStampReadError(false);
          }
        })
        .catch(() => setStampReadError(true));
    return () => {
      current = false;
    };
  }, [focused]);
  const pages = tripRecap(plan, progress.visits, stamps, entries, scope);
  const page = pages[index];
  const linked = stamps.filter((s) =>
    s.links?.some(
      (l) => l.trip === scope && l.stop.startsWith(day.date + ':') && progress.visits[l.stop] === l.date,
    ),
  );
  const [section, setSection] = useState('Today');
  const { tools: openTools } = useLocalSearchParams<{ tools?: string }>();
  const [tools, setTools] = useState(openTools === '1');
  const spendingSummary = useMemo(() => {
    const fallbackBudget =
      typeof plan.budget?.total === 'number' && Number.isFinite(plan.budget.total)
        ? `Planned ${plan.budget.currency === 'INR' ? '₹' + Math.round(plan.budget.total).toLocaleString('en-IN') : plan.budget.total + ' ' + plan.budget.currency}`
        : 'Record real trip expenses';
    if (Platform.OS !== 'web' || typeof window === 'undefined') return fallbackBudget;
    try {
      const book = readExpenses(window.localStorage);
      const match = book.ledgers.find(
        (l) => l.name.trim().toLowerCase() === plan.destination.trim().toLowerCase(),
      );
      if (!match) return fallbackBudget;
      const totals = expenseTotals(match);
      return `Spent ${formatINR(totals.spent)} · Remaining ${formatINR(totals.remaining)}`;
    } catch {
      return fallbackBudget;
    }
  }, [plan.budget?.currency, plan.budget?.total, plan.destination, section, tools, focused]);
  const [showBriefing, setShowBriefing] = useState(false);
  const [map, setMap] = useState(false);
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState('');
  const [ended, setEnded] = useState(false);
  const session = journey?.id === plan.trip_id ? journey : undefined;
  const begun = session?.begun.includes(day.date);
  const activeStop = stops.find((s) => s.key === selected);
  const moment =
    mode ||
    (progress.ready && stops.length && !pendingStops.length ? 'Evening' : begun ? 'On the road' : 'Morning');
  const city = day.city || plan.destination;
  const photo = plan.itinerary.days
    .flatMap((d) => tripStops(d))
    .map((s) => CURATED_BY_ID.get(s.placeId ?? ''))
    .find(Boolean);
  const count = stops.length - pendingStops.length;
  const departure =
    day.date === plan.end_date ? plan.request?.preferences?.constraints?.departure : undefined;
  const finish = departure
    ? Math.min(1200, Number(departure.slice(0, 2)) * 60 + Number(departure.slice(3)) - 90)
    : 1200;
  const changeDay = (date: string) => {
    setDate(date);
    router.setParams({day: date});
    setSelected('');
    setMode('');
    setTools(false);
    setShowBriefing(false);
    setCategory(null);
    setResults(null);
    request.current?.abort();
  };
  useEffect(() => {
    if (focused && !ended && (session?.date !== day.date || session.ended)) {
      if (tripId && !running) end();
      remember({ ...session, ended: false, id: plan.trip_id, date: day.date, begun: session?.begun ?? [] });
    }
  }, [focused, ended, day.date, session, remember, plan.trip_id, running, tripId, end]);
  const back = () => {
    if (showBriefing) setShowBriefing(false);
    else if (tools) setTools(false);
    else if (activeStop) setSelected('');
    else if (section !== 'Today' && !ended) setSection('Today');
    else if (router.canGoBack()) router.back();
    else router.replace('/trips');
  };
  const tabs = (labels: string[], value: string, choose: (label: string) => void) => (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
      {labels.map((label) => (
        <PressableScale
          key={label}
          accessibilityRole="tab"
          accessibilityLabel={label}
          accessibilityState={{ selected: value === label }}
          onPress={() => choose(label)}
          style={{
            minHeight: 48,
            paddingHorizontal: 6,
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 10,
            backgroundColor: value === label ? G.action : G.surface,
          }}
        >
          <Text style={[desk.label, { fontSize: 14, color: value === label ? G.inverse : G.text }]}>
            {label}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
  const lead = activeStop || (moment === 'On the road' ? next : undefined);
  const visit = lead && progress.visits[lead.key];
  const stamped = lead && linked.some((s) => s.id === lead.placeId);
  const details = (stop: TripStop) =>
    stop.placeId && (
      <DeskButton
        quiet
        title={t("screenPlaceDetails")}
        onPress={() => router.push({ pathname: '/destination/[id]', params: { id: stop.placeId! } })}
      />
    );
  const card = (
    <View style={[desk.surface, { padding: 16, gap: 10 }]}>
      <Text style={[desk.label, { color: G.action }]}>
        {activeStop ? t("screenAtAPlace") : moment} · {day.date}
      </Text>
      {lead ? (
        <>
          <Text style={desk.title}>{lead.name}</Text>
          {activeStop && <CulturalLens key={lead.key} place={places.get(lead.placeId ?? '')} open={open} />}
          <DeskButton
            title={t("screenDirections")}
            quiet={!!activeStop}
            onPress={() => open(mapsDirections(lead.point ?? lead.name + ', ' + city))}
          />
          {visit ? (
            <>
              <Text accessibilityLiveRegion="polite" style={desk.label}>
                Visit recorded{stamped ? t("screenManualStampSaved") : !lead.placeId ? t("screenNoCatalogStamp") : ''}
              </Text>
              {lead.placeId && !stamped && (
                <DeskButton quiet title={t("screenRetryStamp")} onPress={() => void stampPassport(lead, visit)} />
              )}
              <DeskButton
                title={t("screenAddToSafarnama")}
                onPress={() => openVisitMemory(lead.name, visit, plan.trip_id, lead.key)}
              />
            </>
          ) : (
            <DeskButton
              title={t("screenMarkVisited")}
              quiet={!activeStop}
              disabled={!progress.ready || progress.saving}
              onPress={() => void record(lead)}
            />
          )}
          {activeStop && details(lead)}
          {activeStop ? (
            <DeskButton quiet title={t("screenBackToDay")} onPress={() => setSelected('')} />
          ) : (
            <DeskButton quiet title={t("screenOpenPlace2")} onPress={() => setSelected(lead.key)} />
          )}
        </>
      ) : moment === 'Morning' ? (
        <>
          <Text style={desk.title}>{city}</Text>
          {photo && (
            <>
              <Image
                source={photo.image}
                accessibilityLabel={photo.place}
                style={{ width: '100%', height: 108, borderRadius: 10 }}
                contentFit="cover"
              />
              <Text style={desk.note} onPress={() => open(photo.sourceUrl)} accessibilityRole="link">
                {photo.place} · {photo.author} · {photo.license}
              </Text>
            </>
          )}
          <Text style={desk.text}>
            {day.theme} · {stops.length} {stops.length===1?t("screenStop"):t("screenStops")}{next ? ' · First up, ' + next.name : ''}
          </Text>
          <DeskButton
            title={today ? t("screenBeginTodaySJourney") : t("screenViewDayRoute")}
            onPress={() => {
              setMode('On the road');
              if (today && !begun)
                remember({
                  ...session,
                  ended: false,
                  id: plan.trip_id,
                  date: day.date,
                  begun: [...(session?.begun ?? []), day.date],
                });
            }}
          />
          <DeskButton
            quiet
            title={t("screenBeforeYouGoBriefing")}
            onPress={() => setShowBriefing(true)}
          />
        </>
      ) : moment === 'Evening' ? (
        <>
          <Text style={desk.title}>Your day in {city}</Text>
          <Text style={desk.text}>
            {count} visits · {linked.length} stamps · {page.memories.length} memories
          </Text>
          {page.memories[0]?.photos?.[0] && (
            <Image
              source={{ uri: page.memories[0].photos[0].dataUrl }}
              style={{ width: '100%', height: 150 }}
              contentFit="contain"
            />
          )}
          <DeskButton
            title={today ? t("screenOpenTodaySSafarnama") : t("screenOpenSafarnama")}
            onPress={() => setSection('Journal')}
          />
          <DeskButton quiet title={t("screenViewStamps")} onPress={() => setSection('Passport')} />
          {days[index + 1] && (
            <DeskButton quiet title={t("screenPreviewTomorrow")} onPress={() => changeDay(days[index + 1].date)} />
          )}
        </>
      ) : (
        <Text style={desk.text}>{t("screenNoMoreScheduledStopsReviewYourDay")}</Text>
      )}
    </View>
  );
  const [edit, setEdit] = useState(false);
  if (edit)
    return (
      <DayRouteEditor
        plan={plan}
        index={index}
        catalog={places}
        close={() => setEdit(false)}
        onBusyChange={() => {}}
      />
    );
  return (
    <>
    <PlanningDesk
      scrollKey={
        index * 100 +
        ['Today', 'Explore', 'Journal', 'Passport'].indexOf(section) * 10 +
        (showBriefing ? 6 : tools ? 1 : activeStop ? 2 : moment === 'Evening' ? 3 : moment === 'On the road' ? 4 : 5)
      }
      title={ended ? t("screenTripEnded") : city + ' · Day ' + (index + 1)}
      onBack={back}
      toolbarAction={
        !ended && (
          <Action
            title={tools ? t("screenDone") : t("screenTripTools")}
            onPress={() => setTools(!tools)}
          />
        )
      }
    >
      {storageError && <Text style={desk.note}>{t("screenCouldNotRestoreOrSaveTripStatus")}</Text>}
      {running && (
        <Text accessibilityLiveRegion="polite" style={desk.label}>
          {signal === 'live' && !gps ? t("screenLocationStaleRefreshInTripTools") : TRACKING_STATUS[signal]}
        </Text>
      )}
      {!ended &&
        tabs(['Today', 'Explore', 'Journal', 'Passport'], section, (value) => {
          setSection(value);
          setTools(false);
          setShowBriefing(false);
          setSelected('');
        })}
      {days.length > 1 &&
        tabs(
          days.map((_, i) => 'Day ' + (i + 1)),
          'Day ' + (index + 1),
          (label) => changeDay(days[Number(label.slice(4)) - 1].date),
        )}
      {!!linkError && (
        <Text accessibilityRole="alert" style={desk.note}>
          {t("screenCouldnTOpenThisLinkTryAgain")}</Text>
      )}
      {!!progress.error && (
        <>
          <Text accessibilityRole="alert" style={desk.note}>
            {progress.error}
          </Text>
          <Action title={t("screenRetrySavedVisits")} onPress={progress.retry} />
        </>
      )}
      {memoryError && (
        <Text style={desk.note}>{t("screenSavedMemoriesUnavailableCheckDeviceStorageAnd")}</Text>
      )}
      {stampReadError && <Text style={desk.note}>{t("screenPassportUnavailableExistingStampsArePreserved")}</Text>}
      {stampError && stampError.key === selected && (
        <Text accessibilityRole="alert" style={desk.note}>
          {t("screenVisitSavedStampCouldNotBeSaved")}</Text>
      )}
      {showBriefing ? (
        <>
          <BeforeYouGoBriefing plan={plan} dayIndex={index} catalog={places} />
          <DeskButton quiet title={t("screenBackToCompanion")} onPress={() => setShowBriefing(false)} />
        </>
      ) : tools ? (
        <View style={desk.surface}>
          <Text style={desk.label}>Trip tools · {city}</Text>
          <DeskButton
            quiet
            title={t("screenBeforeYouGoBriefing")}
            onPress={() => {
              setTools(false);
              setShowBriefing(true);
            }}
          />
          <DeskButton
            quiet
            title={t("screenViewItinerary")}
            onPress={() => {
              appStore.setSavedPlan(plan);
              router.push({ pathname: '/itinerary', params: { day: day.date } });
            }}
          />
          <DeskButton
            quiet
            title={t("screenTrackActualSpending")}
            onPress={() => router.push({ pathname: '/budget', params: { destination: plan.destination } })}
          />
          <DeskButton
            quiet
            title={t("rainAlternatives")}
            onPress={() => router.push({ pathname: '/rain-plan', params: { day: String(index) } })}
          />
          <DeskButton quiet title={t("screenWeatherForecast")} onPress={() => router.push('/weather')} />
          <DeskButton
            quiet
            title={t("screenAskBharat")}
            onPress={() => router.push({ pathname: '/ask-bharat', params: { city } } as never)}
          />
          <DeskButton
            quiet
            title={t("screenAarohTrails")}
            onPress={() => router.push({ pathname: '/trails', params: { city } })}
          />
          <DeskButton
            quiet
            title={t("screenShortOutings")}
            onPress={() => router.push({ pathname: '/outings', params: { city } })}
          />
          <DeskButton
            quiet
            title={t("screenGuideTipPreferences")}
            onPress={() => router.push('/guide-selector' as never)}
          />
          {plan.saved_trip_id ? (
            <DeskButton
              quiet
              title={t("screenOpenPotliPackingList")}
              onPress={() => router.push(('/packing-list/' + plan.saved_trip_id) as never)}
            />
          ) : (
            <Text style={desk.note}>{t("screenSaveYourTripToAnAccountTo")}</Text>
          )}
          {running && <Action title={t("screenStopLiveTracking")} onPress={stopTracking} />}
          <Action title={t("screenNearbyEssentialsMap")} onPress={() => router.push({
            pathname: '/nearby-essentials', params: { city },
          })} />
          {(!running || !gps) && (
            <DeskButton
              quiet
              title={running ? t("screenRefreshLocation") : t("screenEnableLocation")}
              disabled={busy}
              onPress={() => void start(plan.trip_id)}
            />
          )}
          {running && signal === 'denied' && !canAskAgain && Platform.OS !== 'web' && (
            <Action title={t("screenOpenLocationSettings")} onPress={() => void Linking.openSettings()} />
          )}
          <Action
            title={t("screenNearbyStays")}
            onPress={() => router.push({ pathname: '/listings', params: { city, kind: 'hotels' } })}
          />
          <Action
            title={t("screenNearbyFood")}
            onPress={() => router.push({ pathname: '/listings', params: { city, kind: 'restaurants' } })}
          />
          <View style={styles.panel}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t("screenFindNearby")}</Text>
            <Text style={styles.copy}>
              Within {NEARBY_RADIUS_KM} km of your location, sorted by straight-line distance. Check hours
              before you set off.
            </Text>
            <View style={styles.categoryGrid}>
              {NEARBY_CATEGORIES.filter(kind => kind === 'hospital' || kind === 'bank' || kind === 'atm' || kind === 'fuel').map((kind) => {
                const descriptor = CATEGORIES[kind];
                const Icon = descriptor.icon;
                return (
                  <PressableScale
                    key={kind}
                    onPress={() => void lookup(kind)}
                    accessibilityState={{ selected: category === kind, busy: category === kind && loading }}
                    style={[
                      styles.category,
                      compact && { flexBasis: '100%' },
                      { backgroundColor: descriptor.tint },
                      category === kind && styles.categorySelected,
                    ]}
                  >
                    <Icon size={22} color={E.ink} />
                    <Text style={styles.categoryLabel}>{descriptor.title}</Text>
                  </PressableScale>
                );
              })}
            </View>
            {category && (
              <View style={styles.resultList} accessibilityLiveRegion="polite">
                {loading && (
                  <View style={styles.statusTitle}>
                    <ActivityIndicator color={E.ink} />
                    <Text style={styles.copy}>Looking for {categoryLabel} nearby…</Text>
                  </View>
                )}
                {!gps && !loading && (
                  <Text style={styles.copy}>
                    {t("screenEnableLocationForA5KmSearch")}</Text>
                )}
                {nearbyError && (
                  <>
                    <Text accessibilityRole="alert" style={styles.copy}>
                      {t("screenNearbySearchIsTemporarilyUnavailable")}</Text>
                    {!!gps && <Action title={t("screenRetryNearbySearch")} onPress={() => void lookup(category)} />}
                  </>
                )}
                {results?.items.length === 0 && (
                  <Text style={styles.copy}>
                    {t("screenOpenstreetmapHasNoMatchingListingsWithin5")}</Text>
                )}
                {visibleServices.map((item, i) => (
                  <PressableScale
                    key={item.id}
                    style={[
                      styles.result,
                      compact && { flexDirection: 'column', alignItems: 'stretch' },
                      i === 0 && styles.nearest,
                    ]}
                    accessibilityLabel={`Get directions to ${item.name}, ${formatDistance(item.distanceKm)} away`}
                    onPress={() => open(mapsDirections(item))}
                  >
                    <View style={styles.resultCopy}>
                      <Text style={styles.resultName}>{item.name}</Text>
                      <Text style={styles.copy}>
                        {[formatDistance(item.distanceKm), item.address].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.resultAction,
                        compact && { maxWidth: '100%', justifyContent: 'flex-start' },
                      ]}
                    >
                      <Navigation size={18} color={E.ink} />
                      <Text style={styles.categoryLabel}>{t("screenDirections")}</Text>
                    </View>
                  </PressableScale>
                ))}
                {results && results.items.length > 3 && (
                  <PressableScale
                    style={styles.moreNearby}
                    accessibilityState={{ expanded: showAll }}
                    onPress={() => setShowAll((value) => !value)}
                  >
                    <Text style={styles.categoryLabel}>
                      {showAll ? t("screenShowClosestThree") : `Show all ${results.items.length} results`}
                    </Text>
                    <ChevronRight size={17} color={E.ink} />
                  </PressableScale>
                )}
                {!!results?.items.length && (
                  <Text style={styles.copy}>{t("screenListingsFromOpenstreetmapContributors")}</Text>
                )}
                {!loading && (
                  <Action
                    title={!gps ? `Find ${categoryLabel} in Maps` : t("screenSearchMoreInMaps")}
                    onPress={() =>
                      open(
                        mapsSearch(
                          `${CATEGORIES[category].title} near ${gps ? `${gps.lat.toFixed(4)},${gps.lng.toFixed(4)}` : day.city || plan.destination}`,
                        ),
                      )
                    }
                  />
                )}
              </View>
            )}
          </View>

          <DeskButton
            quiet
            title={t("screenEndTrip")}
            onPress={() => {
              stopTracking();
              setEnded(true);
              setTools(false);
              setSection('Journal');
              setSelected('');
              remember({
                ...session,
                id: plan.trip_id,
                date: day.date,
                begun: session?.begun ?? [],
                ended: true,
              });
            }}
          />
        </View>
      ) : section === 'Today' ? (
        <>
          {card}
          {today && !activeStop && moment === 'On the road' && progress.ready && pendingStops.length > 0 && (
            <DayAdvice
              key={day.date}
              plan={plan}
              index={index}
              catalog={places}
              gps={gps}
              completed={stops.filter((s) => progress.visits[s.key]).map((s) => s.name)}
              edit={() => setEdit(true)}
            />
          )}
          {arrival && !activeStop && moment === 'On the road' && (
            <View style={desk.surface}>
              <Text style={desk.label}>You’re near {arrival.name}</Text>
              {['Open', 'Dismiss'].map((action) => (
                <Action
                  key={action}
                  title={action}
                  onPress={() => {
                    if (session) remember({ ...session, arrivals: [...dismissed, arrival.key] });
                    if (action === 'Open') setSelected(arrival.key);
                  }}
                />
              ))}
            </View>
          )}
          {!activeStop && (
            <>
              <View style={desk.surface}>
                <Text style={desk.label}>{t("screenSpendingWeather")}</Text>
                <Text style={desk.note}>{spendingSummary}</Text>
                <Text style={desk.note}>{rainHint}</Text>
                <DeskButton
                  quiet
                  title={t("screenTrackSpending")}
                  onPress={() => router.push({ pathname: '/budget', params: { destination: plan.destination } })}
                />
                <DeskButton
                  quiet
                  title={t("rainAlternatives")}
                  onPress={() => router.push({ pathname: '/rain-plan', params: { day: String(index) } })}
                />
              </View>
              {tabs(['List', 'Map'], map ? 'Map' : 'List', (label) => setMap(label === 'Map'))}
              {map && mapPanel}
              <Text style={desk.label}>
                {count} of {stops.length} {stops.length===1?t("screenStop"):t("screenStops")} visited
              </Text>
              {stops.map((stop, i) => {
                const row = rows.find((r) => r.stop.name === stop.name);
                return (
                  <PressableScale
                    key={stop.key}
                    accessibilityLabel={'Open ' + stop.name}
                    style={desk.surface}
                    onPress={() => setSelected(stop.key)}
                  >
                    <Text style={desk.label}>
                      {i + 1} · {stop.name}
                    </Text>
                    <Text style={desk.note}>
                      {progress.visits[stop.key]
                        ? t("screenVisitRecorded")
                        : row?.start != null
                          ? clockTime(row.start) + ' · ' + row.duration + ' min'
                          : 'Unscheduled · ' + (row?.conflict ?? 'Time unknown')}
                      {row?.stop.locked ? t("screenLocked") : ''}
                    </Text>
                  </PressableScale>
                );
              })}
              {tabs(['Morning', 'On the road', 'Evening'], moment, setMode)}
            </>
          )}
        </>
      ) : section === 'Explore' ? (
        <>
          <TripExplore
            key={day.date}
            plan={plan}
            index={index}
            origin={(today && gps) || next?.point || stops.find((s) => s.point)?.point}
            anchor={
              today && gps
                ? 'your location'
                : next?.point
                  ? next.name
                  : (stops.find((s) => s.point)?.name ?? city)
            }
            minutes={today ? finish - Math.floor((now / 60000 + 330) % 1440) : finish - 540}
          />
          {stops.map((stop) => (
            <DeskButton
              key={stop.key}
              quiet
              title={stop.name}
              onPress={() => {
                setSelected(stop.key);
                setMode('');
                setSection('Today');
              }}
            />
          ))}
        </>
      ) : (
        <TripAlbum
          key={section + day.date}
          pages={pages}
          index={index}
          passport={section === 'Passport'}
          choose={changeDay}
          switchSection={setSection}
        />
      )}
    </PlanningDesk>
    <GuideCompanion
      suppressed={tools || edit || !!activeStop || !!arrival || running || showBriefing}
      tripStage={ended ? 'completed' : 'active'}
      destination={plan.destination}
      savedTripId={plan.saved_trip_id}
    />
    </>
  );
}

function formatDistance(km: number) {
  const metres = Math.round(km * 1000);
  return metres < 1000 ? `${metres} m` : `${km.toFixed(1)} km`;
}

const styles = StyleSheet.create({
  statusTitle: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  column: { flex: 1, minWidth: 0, gap: 12 },
  panel: {
    padding: 15,
    borderRadius: 18,
    backgroundColor: E.card,
    borderWidth: 1,
    borderColor: E.border,
    gap: 11,
  },
  heading: { color: E.ink, fontFamily: F.displayBold, fontSize: 25 },
  copy: { color: '#463B54', fontFamily: F.sans, fontSize: 14, flexShrink: 1 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: {
    flexGrow: 1,
    flexBasis: '44%',
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12,
    padding: 10,
    minHeight: 55,
  },
  categorySelected: { borderColor: E.ink },
  categoryLabel: { color: E.ink, fontFamily: F.sansBold, fontSize: 14, flexShrink: 1 },
  resultList: { gap: 7, paddingTop: 6 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: E.paper,
    borderRadius: 9,
    padding: 10,
  },
  nearest: { borderLeftWidth: 4, borderLeftColor: '#986247' },
  moreNearby: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  resultAction: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 4,
    maxWidth: '45%',
  },
  resultCopy: { flex: 1, gap: 3 },
  resultName: { color: E.ink, fontFamily: F.sansBold, fontSize: 16 },
});
