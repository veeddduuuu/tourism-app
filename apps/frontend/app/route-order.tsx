import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, useJourneyStyles } from '../components/common/JourneyScreen';
import { useApiQuery } from '../hooks/useApiQuery';
import { getPlaces } from '../services/endpoints';
import { ROUTE_KEY, moveRouteStop, optimizeRoute, readRoute, routeKm, saveRoute, validRouteStop, type RouteStop } from '../lib/routeOrder';
export default function RouteOrderScreen() {
  const s = useJourneyStyles();
  const { city } = useLocalSearchParams<{ city?: string }>();
  const initialCity = typeof city === 'string' && city.trim() ? city : 'Jaipur';
  const [draft, setDraft] = useState(initialCity), [query, setQuery] = useState(initialCity);
  const [stops, setStops] = useState<RouteStop[]>([]), [proposal, setProposal] = useState<RouteStop[] | null>(null), [undo, setUndo] = useState<RouteStop[] | null>(null);
  const [expected, setExpected] = useState<string | null>(null), [blocked, setBlocked] = useState(Platform.OS !== 'web');
  const [notice, setNotice] = useState(''), [error, setError] = useState('');
  const result = useApiQuery(signal => getPlaces({ search: query, limit: 20 }, signal), [query]);
  function load() {
    try {
      if (Platform.OS !== 'web') throw new Error('Native route saving is pending. You can explore an order in this session.');
      const saved = readRoute(window.localStorage); setStops(saved); setExpected(window.localStorage.getItem(ROUTE_KEY)); setBlocked(false); setError(''); setProposal(null); setUndo(null); setNotice('Loaded your saved route snapshot. Catalog opening information may be outdated.');
    } catch (e) { setBlocked(true); setError((e as Error).message); }
  }
  useEffect(() => { load(); }, []);
  function change(next: RouteStop[]) { setUndo(null); setStops(next); setProposal(null); setNotice('Unsaved order. Save explicitly to keep it on this browser.'); setError(''); }
  function run(action: () => void) { try { action(); setError(''); } catch (e) { setError((e as Error).message); } }
  return <JourneyScreen title="Route order" intro="Choose up to eight catalog places. Pin the stops you want to keep in place, then compare a shorter order.">
    <View style={s.panel}><Text style={s.tag}>SMART ROUTE / GEOMETRIC PLANNING</Text><Text style={s.muted}>Distances connect catalog coordinates, not roads or walking paths. Traffic, travel times, access and opening-hour scheduling are unknown. Read catalog hours and confirm locally; position locks preserve your own constraints. This tool saves a separate browser-local order and does not rewrite your AI itinerary.</Text></View>
    {error ? <View style={s.panel} accessibilityRole="alert"><Text style={s.muted}>{error}</Text><Action title="Reload saved route" onPress={load} /></View> : null}
    {notice ? <Text style={s.muted} accessibilityLiveRegion="polite">{notice}</Text> : null}
    <TextInput accessibilityLabel="Find route places" style={s.input} value={draft} onChangeText={setDraft} placeholder="City or place, for example Jaipur" placeholderTextColor="#AAA" onSubmitEditing={() => setQuery(draft.trim())} />
    <Action title="Find catalog stops" onPress={() => setQuery(draft.trim())} />
    <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} empty={!result.data?.items.length ? 'No catalog places match. Try a city or landmark.' : undefined} />
    {!result.loading && !result.error ? <View style={s.panel}><Text style={s.heading}>Catalog candidates</Text><Text style={s.muted}>Showing up to 20 of {result.data?.total ?? 0} results. Refine your search to find another place.</Text>{result.data?.items.map(p => {
      const candidate: RouteStop = { id: p.id, name: p.name, lat: p.lat!, lng: p.lng!, timings: p.timings, locked: false };
      const selected = stops.some(x => x.id === p.id), valid = validRouteStop(candidate);
      return <View key={p.id} style={{ gap: 8, marginBottom: 12 }}><Text style={s.muted}>{p.name} · {p.cityName || 'City not recorded'}</Text><Action title={`${selected ? 'Selected' : 'Add'} ${p.name}`} disabled={selected || !valid || stops.length >= 8} onPress={() => change([...stops, candidate])} />{!valid ? <Text style={s.muted}>Coordinates unavailable; excluded from distance ordering.</Text> : null}</View>;
    })}</View> : null}
    <View style={s.panel}><Text style={s.heading}>Your order · {stops.length} stops</Text><Text style={s.muted}>Current straight-line distance: {routeKm(stops).toFixed(2)} km · Open path; no return leg</Text>
      {!stops.length ? <Text style={s.muted}>Choose your starting place first, then add more stops.</Text> : null}
      {stops.map((stop, i) => <View key={stop.id} style={{ gap: 8, marginVertical: 8 }}><Text style={s.heading}>{i + 1}. {stop.name}{i === 0 ? ' · Start fixed' : stop.locked ? ' · Position locked' : ''}</Text><Text style={s.muted}>Catalog hours: {stop.timings || 'Unknown'}. No live opening verification.</Text><View style={s.row}>
        <Action title={`Open ${stop.name}`} onPress={() => router.push(`/destination/${stop.id}` as never)} />
        {i > 0 ? <><Action title={`${stop.locked ? 'Unlock' : 'Lock'} ${stop.name}`} onPress={() => change(stops.map(x => x.id === stop.id ? { ...x, locked: !x.locked } : x))} />
          <Action title={`Earlier ${stop.name}`} disabled={i <= 1 || stop.locked || stops[i - 1].locked} onPress={() => run(() => change(moveRouteStop(stops, i, -1)))} /><Action title={`Later ${stop.name}`} disabled={i === stops.length - 1 || stop.locked || stops[i + 1]?.locked} onPress={() => run(() => change(moveRouteStop(stops, i, 1)))} /></> : null}
        <Action title={`Remove ${stop.name}`} disabled={stops.slice(i).some(x => x.locked)} onPress={() => change(stops.filter(x => x.id !== stop.id))} />
      </View></View>)}
      <View style={s.row}><Action title="Compare shorter order" disabled={stops.length < 3} onPress={() => run(() => { setProposal(optimizeRoute(stops)); setNotice('Proposal only. Your current order is unchanged.'); })} /><Action title="Save route on this browser" disabled={blocked} onPress={() => run(() => { setExpected(saveRoute(window.localStorage, stops, expected)); setNotice('Route order saved on this browser.'); })} /><Action title="Reload saved route" onPress={load} /></View>
    </View>
    {proposal ? <View style={s.panel}><Text style={s.heading}>Proposed order</Text><Text style={s.muted}>Before {routeKm(stops).toFixed(2)} km · Proposed {routeKm(proposal).toFixed(2)} km straight-line distance</Text>{proposal.map((stop, i) => <Text style={s.muted} key={stop.id}>{i + 1}. {stop.name}</Text>)}<Text style={s.muted}>{routeKm(stops) - routeKm(proposal) < 0.000001 ? 'Your current order is already shortest under these position locks.' : 'This reduces the straight-line total only. It does not establish faster or accessible travel.'}</Text><View style={s.row}><Action title="Accept proposed order" onPress={() => { const before = stops; change(proposal); setUndo(before); }} /><Action title="Reject proposed order" onPress={() => { setProposal(null); setNotice('Proposal rejected. Current order unchanged.'); }} /></View></View> : null}
    {undo ? <Action title="Undo accepted route order" onPress={() => { change(undo); setUndo(null); }} /> : null}
  </JourneyScreen>;
}
