import test from 'node:test';
import assert from 'node:assert/strict';
import { getTrailById, PUBLISHED_TRAILS } from '../constants/trailsCatalog';
import {
  buildManualPassportCandidate,
  buildTrailMapMarkers,
  buildTrailTripDraft,
  claimManualTrailStamp,
  completeTrailStop,
  computeTrailDurations,
  computeTrailProgressSummary,
  enrichTrailWithCatalogPlaces,
  filterPublishableTrails,
  findMostRecentActiveTrail,
  formatDurationMinutes,
  readTrailsProgress,
  resetTrailProgress,
  resumeSkippedStop,
  setActiveStopIndex,
  skipTrailStop,
  startOrResumeTrail,
  TRAILS_PROGRESS_KEY,
  trailStopDirectionsUrl,
  writeTrailsProgress,
  type StorageLike,
  type TrailsProgressMap,
} from './trails';
import { readManualPassport, updateManualPassport } from './manualPassport';
import type { Place } from '../services/contracts';

function memoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

test('published trails catalog covers all 6 themes and rejects unsourced routes', () => {
  assert.equal(PUBLISHED_TRAILS.length, 6);
  const themes = new Set(PUBLISHED_TRAILS.map((t) => t.theme));
  assert.deepEqual(
    themes,
    new Set(['heritage', 'food', 'market', 'cinema', 'architecture', 'textile'])
  );

  const sample = PUBLISHED_TRAILS[0];
  const { published, rejected } = filterPublishableTrails([
    sample,
    { ...sample, id: 'unsourced', slug: 'unsourced', sources: [] },
    { ...sample, id: 'draft', slug: 'draft', status: 'draft' },
  ]);
  assert.equal(published.length, 1);
  assert.equal(rejected.length, 2);
});

test('walk through a real catalog trail, skip and resume a stop', () => {
  const jaipur = getTrailById('jaipur-architecture');
  assert.ok(jaipur);

  const catalogPlaces: Place[] = [
    {
      id: 'dc74ef89-3076-44ec-9c3d-961ffc6373ff',
      name: 'Hawa Mahal',
      category: 'heritage',
      lat: 26.9239,
      lng: 75.8267,
      rating: 4.8,
      entryFee: 200,
      timings: '09:00 - 16:30',
      historyBrief: 'Palace of Winds.',
      images: [],
      wikipediaUrl: 'https://en.wikipedia.org/wiki/Hawa_Mahal',
      cityId: null,
      cityName: 'Jaipur',
      stateId: null,
      stateName: 'Rajasthan',
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Amber Fort',
      category: 'fort',
      lat: 26.9855,
      lng: 75.8513,
      rating: 4.8,
      entryFee: 100,
      timings: '08:00 - 17:30',
      historyBrief: 'Hilltop fort.',
      images: [],
      wikipediaUrl: null,
      cityId: null,
      cityName: 'Jaipur',
      stateId: null,
      stateName: 'Rajasthan',
    },
  ];

  const enriched = enrichTrailWithCatalogPlaces(jaipur, catalogPlaces);
  assert.equal(enriched.catalogResolved, true);
  assert.equal(enriched.matchedCount, 2);
  assert.equal(enriched.stops[0].catalogLinked, true);
  assert.equal(enriched.stops[3].catalogLinked, false);

  let map: TrailsProgressMap = {};
  const started = startOrResumeTrail(map, jaipur, '2026-12-19T08:00:00Z');
  map = started.map;
  assert.equal(started.resumedStopIndex, 0);

  // Complete stop 1 (Hawa Mahal)
  map = completeTrailStop(map, jaipur, 'hawa-mahal', '2026-12-19T08:45:00Z');
  assert.equal(map[jaipur.id].activeStopIndex, 1);

  // Skip stop 2 (Jantar Mantar) -> advances to stop 3 (City Palace)
  map = skipTrailStop(map, jaipur, 'jantar-mantar-jaipur', 'Closed today', '2026-12-19T08:50:00Z');
  assert.equal(map[jaipur.id].activeStopIndex, 2);
  assert.equal(map[jaipur.id].stops['jantar-mantar-jaipur'].status, 'skipped');
  assert.equal(map[jaipur.id].stops['jantar-mantar-jaipur'].skipReason, 'Closed today');

  const midSummary = computeTrailProgressSummary(jaipur, map[jaipur.id]);
  assert.equal(midSummary.completedCount, 1);
  assert.equal(midSummary.skippedCount, 1);
  assert.equal(midSummary.pendingCount, 3);
  assert.equal(midSummary.skippedStops[0].id, 'jantar-mantar-jaipur');
  assert.equal(midSummary.canClaimManualStamp, false);

  // Most recent active trail points to jaipur
  const active = findMostRecentActiveTrail(PUBLISHED_TRAILS, map);
  assert.equal(active?.trail.id, 'jaipur-architecture');

  // Resume skipped stop 2 -> returns to pending and sets activeStopIndex to 1
  map = resumeSkippedStop(map, jaipur, 'jantar-mantar-jaipur', '2026-12-19T09:10:00Z');
  assert.equal(map[jaipur.id].activeStopIndex, 1);
  assert.equal(map[jaipur.id].stops['jantar-mantar-jaipur'].status, 'pending');

  // Manual step navigation clamps cleanly
  map = setActiveStopIndex(map, jaipur, 99, '2026-12-19T09:12:00Z');
  assert.equal(map[jaipur.id].activeStopIndex, jaipur.stops.length - 1);
});

test('missing route data is surfaced honestly in map markers, durations, directions, and completeness', () => {
  const varanasi = getTrailById('varanasi-textiles');
  assert.ok(varanasi);

  const enriched = enrichTrailWithCatalogPlaces(varanasi, null);
  assert.equal(enriched.catalogResolved, false);
  assert.equal(enriched.completeness.missingCoordsStops, 1);
  assert.ok(enriched.completeness.missingDurationStops >= 1);
  assert.ok(enriched.completeness.missingHoursStops >= 1);

  const { markers, omittedStops } = buildTrailMapMarkers(enriched.stops, null, 0);
  assert.equal(markers.length, 3);
  assert.equal(omittedStops.length, 1);
  assert.equal(omittedStops[0].id, 'madanpura-weaving-quarter');

  const fallbackDir = trailStopDirectionsUrl(omittedStops[0], varanasi.city);
  assert.equal(fallbackDir.mode, 'search');
  assert.ok(fallbackDir.url.includes('Madanpura'));

  const durations = computeTrailDurations(varanasi.stops, true);
  assert.equal(durations.hasUnknownVisit, true);
  assert.equal(durations.hasUnknownTravel, true);
  assert.equal(durations.knownVisitMin, 140);
  assert.equal(durations.knownTravelMin, 37);
  assert.ok(durations.relaxedTotalMin > durations.totalKnownMin);
  assert.equal(formatDurationMinutes(null), 'Duration unavailable');
});

test('manual trail completion and stamps stay strictly separate from verified GPS visits', () => {
  const jaipur = getTrailById('jaipur-architecture');
  assert.ok(jaipur);

  let map: TrailsProgressMap = {};
  assert.throws(() => claimManualTrailStamp(map, jaipur), /remaining stops/);

  for (const stop of jaipur.stops) {
    map = completeTrailStop(map, jaipur, stop.id, '2026-12-19T12:00:00Z');
  }
  map = claimManualTrailStamp(map, jaipur, '2026-12-19T12:05:00Z');
  const stamp = map[jaipur.id].manualStamp;
  assert.ok(stamp);
  assert.equal(stamp.method, 'manual');
  assert.equal(stamp.countsTowardVerifiedBadges, false);

  // Only UUID catalog-linked stops can enter ManualPassport; editorial stops return null.
  const enriched = enrichTrailWithCatalogPlaces(jaipur, [
    {
      id: 'dc74ef89-3076-44ec-9c3d-961ffc6373ff',
      name: 'Hawa Mahal',
      category: 'heritage',
      lat: 26.9239,
      lng: 75.8267,
      rating: 4.8,
      entryFee: 200,
      timings: null,
      historyBrief: null,
      images: [],
      wikipediaUrl: null,
      cityId: null,
      cityName: 'Jaipur',
      stateId: null,
      stateName: 'Rajasthan',
    },
  ]);

  const catalogCandidate = buildManualPassportCandidate(enriched.stops[0], jaipur);
  const editorialCandidate = buildManualPassportCandidate(enriched.stops[3], jaipur);
  assert.ok(catalogCandidate);
  assert.equal(editorialCandidate, null);

  const storage = memoryStorage();
  updateManualPassport(storage, catalogCandidate);
  const passportVisits = readManualPassport(storage);
  assert.equal(passportVisits.length, 1);
  assert.equal(passportVisits[0].method, 'manual');
});

test('trails progress storage roundtrips and protects corrupted data', () => {
  const pune = getTrailById('peshwa-pune-heritage');
  assert.ok(pune);
  const storage = memoryStorage();

  let map: TrailsProgressMap = {};
  map = completeTrailStop(map, pune, pune.stops[0].id, '2026-12-19T09:00:00Z');
  writeTrailsProgress(storage, map);
  const loaded = readTrailsProgress(storage);
  assert.equal(loaded[pune.id].stops[pune.stops[0].id].status, 'completed');

  const cleared = resetTrailProgress(loaded, pune.id);
  writeTrailsProgress(storage, cleared);
  assert.deepEqual(readTrailsProgress(storage), {});

  const corrupt = memoryStorage({ [TRAILS_PROGRESS_KEY]: '{broken-json' });
  assert.throws(() => readTrailsProgress(corrupt), /preserved/);
});

test('buildTrailTripDraft creates a valid trip draft without mutating active plans', () => {
  const misal = getTrailById('pune-misal-breakfast');
  assert.ok(misal);
  const draft = buildTrailTripDraft(misal, null, true);
  assert.equal(draft.destination, 'Pune, Maharashtra');
  assert.equal(draft.pace, 'relaxed');
  assert.ok(draft.interests.includes('food'));
  assert.ok(draft.constraints?.mustVisit?.includes('Bedekar'));
});
