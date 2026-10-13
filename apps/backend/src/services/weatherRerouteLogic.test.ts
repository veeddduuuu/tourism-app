import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { NearbyPlace } from './catalog';
import {
  ALTERNATIVE_COUNT,
  buildAlternatives,
  detectOutdoorActivities,
  rankIndoorCandidates,
  weatherSignal,
} from './weatherRerouteLogic';

const forecast = (over: Partial<{ precipitation_chance: number; weather_code: number; high_c: number }>) => ({
  date: '2026-10-12',
  condition: 'moderate rain',
  high_c: 30,
  low_c: 22,
  precipitation_chance: 20,
  weather_code: 3,
  ...over,
});

test('weatherSignal flags rain, storms and heat from live data', () => {
  assert.equal(weatherSignal('d', forecast({ precipitation_chance: 80 })).stressed, true);
  assert.equal(weatherSignal('d', forecast({ weather_code: 95 })).stressed, true);
  assert.equal(weatherSignal('d', forecast({ high_c: 43 })).stressed, true);
  const fine = weatherSignal('d', forecast({ precipitation_chance: 10, weather_code: 1 }));
  assert.equal(fine.stressed, false);
  assert.equal(fine.source, 'open-meteo');
});

test('weatherSignal without live data is not stressed unless assumed', () => {
  const none = weatherSignal('d', null, { unavailableNote: 'beyond horizon' });
  assert.equal(none.stressed, false);
  assert.deepEqual(none.reasons, ['beyond horizon']);
  const assumed = weatherSignal('d', null, { assumeBad: true });
  assert.equal(assumed.stressed, true);
  assert.equal(assumed.source, 'assumed');
});

test('detectOutdoorActivities reads slots and outdoor stop categories', () => {
  const found = detectOutdoorActivities({
    date: 'd',
    morning: 'Boat ride on Lake Pichola',
    afternoon: 'City Palace museum',
    evening: 'Sunset at Sajjangarh',
    stops: [
      { name: 'Fateh Sagar Lake', place_id: 'x', from_catalog: true, category: 'nature', lat: null, lng: null },
    ],
  });
  assert.deepEqual(found.map((a) => a.slot), ['morning', 'evening', 'stop']);
  assert.ok(found[0].signals.includes('boat'));
});

const near = (id: string, category: string, distanceKm: number | null, rating = 4): NearbyPlace => ({
  ref: '',
  id,
  name: `Place ${id}`,
  category,
  city: 'Udaipur',
  cityId: 'c',
  brief: '',
  lat: 24.5,
  lng: 73.7,
  rating,
  distanceKm,
});

test('rankIndoorCandidates prefers museums and closer places', () => {
  const ranked = rankIndoorCandidates(
    [near('a', 'heritage', 2), near('b', 'museum', 10), near('c', 'museum', 1), near('d', 'other', 0.5)],
    15
  );
  assert.deepEqual(ranked.map((r) => r.id), ['c', 'b', 'a', 'd']);
  assert.deepEqual(ranked.map((r) => r.ref), ['C1', 'C2', 'C3', 'C4']);
});

test('rankIndoorCandidates never offers open-air sites as shelter', () => {
  const ranked = rankIndoorCandidates(
    [
      { ...near('ghat', 'heritage', 1), name: 'Dashashwamedh Ghat' },
      { ...near('bagh', 'heritage', 1), name: 'Jallianwala Bagh' },
      { ...near('lake', 'heritage', 1), name: 'Fateh Sagar Lake' },
      { ...near('museum', 'museum', 3), name: 'Bharat Kala Bhavan' },
    ],
    15
  );
  assert.deepEqual(ranked.map((r) => r.id), ['museum']);
});

test('buildAlternatives: valid LLM picks first, reasons cite weather and type', () => {
  const signal = weatherSignal('d', forecast({ precipitation_chance: 85 }));
  const ranked = rankIndoorCandidates([near('a', 'museum', 1), near('b', 'temple', 3), near('c', 'fort', 6)], 15);
  const alts = buildAlternatives({
    ranked,
    picks: [
      { ref: 'C3', reason: 'Palace halls stay dry', replaces: 'morning: boat ride' },
      { ref: 'C99', reason: 'bogus', replaces: '' },
    ],
    signal,
    outdoor: [{ slot: 'morning', text: 'Boat ride', signals: ['boat'] }],
    foods: [],
    city: 'Udaipur',
    radiusKm: 15,
  });
  assert.equal(alts.length, ALTERNATIVE_COUNT);
  assert.equal(alts[0].place_id, 'c');
  assert.match(alts[0].reason, /85% chance of rain/);
  assert.match(alts[0].reason, /fort/);
  assert.ok(alts.every((a) => a.from_catalog && a.lat != null));
  assert.equal(alts[1].replaces, 'morning: Boat ride');
});

test('buildAlternatives: few catalog places → foods, then labeled fallbacks', () => {
  const signal = weatherSignal('d', null, { assumeBad: true });
  const alts = buildAlternatives({
    ranked: rankIndoorCandidates([near('a', 'museum', 2)], 30),
    picks: [],
    signal,
    outdoor: [],
    foods: [{ id: 'f1', name: 'Dal Baati Churma', description: null }],
    city: 'Udaipur',
    radiusKm: 30,
  });
  assert.deepEqual(alts.map((a) => a.kind), ['place', 'food', 'fallback']);
  assert.equal(alts[2].from_catalog, false);
  assert.match(alts[2].reason, /not from the Aaroh catalog/);
});
