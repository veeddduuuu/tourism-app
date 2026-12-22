import { useAppLanguage } from "../providers/AppLanguageProvider";
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from 'expo-router';
import Text from "../components/common/ReadableText";
import { PlanningDesk, desk } from "../components/trip/PlanningDesk";
import { Action, QueryFeedback } from '../components/common/JourneyScreen';
import { useApiQuery } from '../hooks/useApiQuery';
import { getPlaces } from '../services/endpoints';
import { ROUTE_KEY, moveRouteStop, optimizeRoute, readRoute, routeKm, saveRoute, validRouteStop, type RouteStop } from '../lib/routeOrder';
export default function RouteOrderScreen() {
  const { t } = useAppLanguage();

  const { city } = useLocalSearchParams<{ city?: string }>();
  const initialCity = typeof city === 'string' && city.trim() ? city : 'Jaipur';
  const [draft, setDraft] = useState(initialCity), [query, setQuery] = useState(initialCity);
  const [stops, setStops] = useState<RouteStop[]>([]), [proposal, setProposal] = useState<RouteStop[] | null>(null), [undo, setUndo] = useState<RouteStop[] | null>(null);
  const [expected, setExpected] = useState<string | null>(null), [blocked, setBlocked] = useState(Platform.OS !== 'web');
  const [notice, setNotice] = useState(''), [error, setError] = useState('');
  const result = useApiQuery(signal => getPlaces({ search: query, limit: 20 }, signal), [query]);
  function load() {
    try {
      if (Platform.OS !== 'web') { setNotice('This order is available for this session. Use the web app to save it.'); return; }
      const saved = readRoute(window.localStorage); setStops(saved); setExpected(window.localStorage.getItem(ROUTE_KEY)); setBlocked(false); setError(''); setProposal(null); setUndo(null); setNotice(saved.length ? 'Loaded the route saved on this browser.' : '');
    } catch (e) { setBlocked(true); setError((e as Error).message); }
  }
  useEffect(() => { load(); }, []);
  function change(next: RouteStop[]) { setUndo(null); setStops(next); setProposal(null); setNotice('Unsaved order. Save explicitly to keep it on this browser.'); setError(''); }
  function run(action: () => void) { try { action(); setError(''); } catch (e) { setError((e as Error).message); } }
  return <PlanningDesk title={t("screenYourItinerary")} heading="Route order" onBack={() =>
    router.canGoBack() ? router.back() : router.replace("/itinerary")}>
    <Text style={desk.text}>{t("screenCompareTheStraightLineDistanceBetweenUp")}</Text>
    {error ? <View style={desk.surface} accessibilityRole="alert"><Text style={desk.note}>{error}</Text><Action title={t("screenReloadSavedRoute")} onPress={load} /></View> : null}
    {notice ? <Text style={desk.note} accessibilityLiveRegion="polite">{notice}</Text> : null}
    <TextInput accessibilityLabel={t("screenFindRoutePlaces")} style={desk.input} value={draft} onChangeText={setDraft} placeholder={t("screenCityOrPlaceForExampleJaipur")} placeholderTextColor="#AAA" onSubmitEditing={() => setQuery(draft.trim())} />
    <Action title={t("screenFindStops")} onPress={() => setQuery(draft.trim())} />
    <View style={desk.surface}><Text style={desk.label}>Your order · {stops.length} stops</Text><Text style={desk.note}>Current straight-line distance: {routeKm(stops).toFixed(2)} km · Open path; no return leg</Text>
      {!stops.length ? <Text style={desk.note}>{t("screenChooseYourStartingPlaceFirstThenAdd")}</Text> : null}
      {stops.map((stop, i) => <View key={stop.id} style={{ gap: 8, marginVertical: 8 }}><Text style={desk.label}>{i + 1}. {stop.name}{i === 0 ? t("screenStartFixed") : stop.locked ? t("screenPositionLocked") : ''}</Text><Text style={desk.note}>Listed hours: {stop.timings || 'Unknown'}. No live opening verification.</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Action title={`Open ${stop.name}`} onPress={() => router.push(`/destination/${stop.id}` as never)} />
        {i > 0 ? <><Action title={`${stop.locked ? 'Unlock' : 'Lock'} ${stop.name}`} onPress={() => change(stops.map(x => x.id === stop.id ? { ...x, locked: !x.locked } : x))} />
          <Action title={`Earlier ${stop.name}`} disabled={i <= 1 || stop.locked || stops[i - 1].locked} onPress={() => run(() => change(moveRouteStop(stops, i, -1)))} /><Action title={`Later ${stop.name}`} disabled={i === stops.length - 1 || stop.locked || stops[i + 1]?.locked} onPress={() => run(() => change(moveRouteStop(stops, i, 1)))} /></> : null}
        <Action title={`Remove ${stop.name}`} disabled={stops.slice(i).some(x => x.locked)} onPress={() => change(stops.filter(x => x.id !== stop.id))} />
      </View></View>)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Action title={t("screenCompareShorterOrder")} disabled={stops.length < 3} onPress={() => run(() => { setProposal(optimizeRoute(stops)); setNotice('Proposal only. Your current order is unchanged.'); })} /><Action title={t("screenSaveRouteOnThisBrowser")} disabled={blocked} onPress={() => run(() => { setExpected(saveRoute(window.localStorage, stops, expected)); setNotice('Route order saved on this browser.'); })} /><Action title={t("screenReloadSavedRoute")} onPress={load} /></View>
    </View>
    {proposal ? <View style={desk.surface}><Text style={desk.label}>{t("screenProposedOrder")}</Text><Text style={desk.note}>Before {routeKm(stops).toFixed(2)} km · Proposed {routeKm(proposal).toFixed(2)} km straight-line distance</Text>{proposal.map((stop, i) => <Text style={desk.note} key={stop.id}>{i + 1}. {stop.name}</Text>)}<Text style={desk.note}>{routeKm(stops) - routeKm(proposal) < 0.000001 ? t("screenYourCurrentOrderIsAlreadyShortestUnder") : t("screenCheckDirectionsOpeningHoursAndAccessBefore")}</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Action title={t("screenAcceptProposedOrder")} onPress={() => { const before = stops; change(proposal); setUndo(before); }} /><Action title={t("screenRejectProposedOrder")} onPress={() => { setProposal(null); setNotice('Proposal rejected. Current order unchanged.'); }} /></View></View> : null}
    {undo ? <Action title={t("screenUndoAcceptedRouteOrder")} onPress={() => { change(undo); setUndo(null); }} /> : null}
    <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} empty={!result.data?.items.length ? t("screenNoPlacesFoundTryACityOr") : undefined} />
    {!result.loading && !result.error ? <View style={desk.surface}><Text style={desk.label}>{t("screenPlacesToAdd")}</Text><Text style={desk.note}>Showing up to 20 of {result.data?.total ?? 0} results. Refine your search to find another place.</Text>{result.data?.items.map(p => {
      const candidate: RouteStop = { id: p.id, name: p.name, lat: p.lat!, lng: p.lng!, timings: p.timings, locked: false };
      const selected = stops.some(x => x.id === p.id), valid = validRouteStop(candidate);
      return <View key={p.id} style={{ gap: 8, marginBottom: 12 }}><Text style={desk.note}>{p.name} · {p.cityName || 'City not recorded'}</Text><Action title={`${selected ? 'Selected' : 'Add'} ${p.name}`} disabled={selected || !valid || stops.length >= 8} onPress={() => change([...stops, candidate])} />{!valid ? <Text style={desk.note}>{t("screenCoordinatesUnavailableExcludedFromDistanceOrdering")}</Text> : null}</View>;
    })}</View> : null}
  </PlanningDesk>;
}
