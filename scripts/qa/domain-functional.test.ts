import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dayStops, reviseDay, routeVersion, stopKey } from '../../packages/shared/src/dayRoute';
import { checkItinerary } from '../../packages/shared/src/tripReview';
import { distanceKm, NEARBY_CATEGORIES, NEARBY_RADIUS_KM, validCoordinates } from '../../packages/shared/src/tripCompanion';
import {
  dailyCosts,
  envelopeHint,
  reconcileBudget,
  remainingDailyHint,
  selectedLodgingCost,
  selectedTravelCost,
  tripNights,
} from '../../apps/backend/src/tripPlanner/budgetMath';
import { TripMemory } from '../../apps/backend/src/tripPlanner/memory';
import type { TripPlanRequest } from '../../apps/backend/src/tripPlanner/types';
import { clockTime, schedule } from '../../apps/frontend/lib/daySchedule';
import { cityForDay, placesForDay } from '../../apps/frontend/lib/itineraryStops';
import {
  deleteJournalEntry,
  JOURNAL_KEY,
  readJournal,
  saveJournalEntry,
  type JournalEntry,
  type JournalStorage,
} from '../../apps/frontend/lib/journal';
import { journalHTML } from '../../apps/frontend/lib/journalExport';
import { PASSPORT_KEY, readManualPassport, updateManualPassport } from '../../apps/frontend/lib/manualPassport';
import { formatDateTime, formatDistance, policyText, visitStatusText } from '../../apps/frontend/components/passport/passportFormat';
import type { ItineraryDay, Place, TripPlan } from '../../apps/frontend/services/contracts';

function memoryStorage(): JournalStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}

function makePlanRequest(overrides: Partial<TripPlanRequest> = {}): TripPlanRequest {
  return {
    destination: 'Jaipur',
    origin: 'Delhi',
    start_date: '2026-11-10',
    end_date: '2026-11-12',
    budget: { amount: 20000, currency: 'INR' },
    travelers: 2,
    preferences: {
      pace: 'moderate',
      interests: ['heritage'],
      stay_type: 'budget',
      transport_mode: 'train',
    },
    ...overrides,
  };
}

test('shared/dayRoute merges stops and legacy places without case-insensitive duplicates', () => {
  const merged = dayStops({
    morning: 'Amber Fort',
    afternoon: 'Hawa Mahal',
    evening: 'Johari Bazaar',
    stops: [
      { name: 'Amber Fort', place_id: 'p-1', from_catalog: true, lat: 26.9855, lng: 75.8513, category: 'fort' },
    ],
    places: ['amber fort', '  Hawa Mahal  ', '   '],
  });
  assert.equal(merged.length, 2);
  assert.equal(merged[0].place_id, 'p-1');
  assert.equal(merged[1].name, 'Hawa Mahal');
  assert.equal(merged[1].from_catalog, false);
});

test('shared/dayRoute reviseDay enforces locks, uniqueness, count bounds and preserves unchanged prose', () => {
  const s1 = { name: 'Amber Fort', place_id: 'p-1', from_catalog: true, lat: 26.98, lng: 75.85, category: 'fort', locked: true };
  const s2 = { name: 'City Palace', place_id: 'p-2', from_catalog: true, lat: 26.92, lng: 75.82, category: 'palace', locked: false };
  const day = {
    morning: 'Visit Amber Fort early.',
    afternoon: 'Tour City Palace.',
    evening: 'Rest.',
    stops: [s1, s2],
    places: ['Amber Fort', 'City Palace'],
  };

  assert.equal(stopKey(s1), 'id:p-1');
  assert.equal(stopKey({ ...s2, place_id: null }), 'name:City Palace');

  // Unchanged order keeps prose untouched
  const unchanged = reviseDay(day, [s1, s2]);
  assert.equal(unchanged.morning, 'Visit Amber Fort early.');

  // Empty or duplicate stops throw
  assert.throws(() => reviseDay(day, []), /Keep at least one stop/);
  assert.throws(() => reviseDay(day, [s1, s1]), /already on the route/);

  // Moving a locked stop throws
  assert.throws(() => reviseDay(day, [s2, s1]), /Unlock Amber Fort/);

  // Unlocked stop reorder keeps locked slot 0 fixed and redistributes slot text
  const s3 = { name: 'Hawa Mahal', place_id: 'p-3', from_catalog: true, lat: 26.92, lng: 75.82, category: 'landmark' };
  const reordered = reviseDay(day, [s1, s3, s2]);
  assert.equal(reordered.morning, 'Amber Fort');
  assert.equal(reordered.afternoon, 'Hawa Mahal');
  assert.equal(reordered.evening, 'City Palace');
  assert.notEqual(routeVersion(reordered.stops), routeVersion(day.stops));
});

test('shared/tripReview validates budget conflicts, duplicate stops and time overlaps', () => {
  const checks = checkItinerary(
    [
      {
        date: '2026-11-10',
        estimated_cost: 6000,
        morning: '09:00-11:30 Amber Fort',
        afternoon: '11:00-13:00 City Palace', // overlaps morning
        evening: '19:00-18:00 Invalid evening', // end <= start
        stops: [
          { name: 'Amber Fort', place_id: 'p1' },
          { name: 'Amber Fort Copy', place_id: 'p1' }, // same place_id
        ],
      },
    ],
    5000,
    4500
  );

  const codes = checks.map((c) => c.code);
  assert.ok(codes.includes('budget'));
  assert.ok(codes.includes('duplicate'));
  assert.ok(codes.includes('overlap'));
  assert.ok(codes.includes('time'));
  assert.ok(codes.includes('evidence'));
});

test('shared/tripCompanion validates coordinates and Haversine distances', () => {
  assert.deepEqual([...NEARBY_CATEGORIES], ['hospital', 'bank', 'atm', 'fuel']);
  assert.equal(NEARBY_RADIUS_KM, 5);
  assert.equal(validCoordinates({ lat: 26.9, lng: 75.8 }), true);
  assert.equal(validCoordinates({ lat: 91, lng: 75.8 }), false);
  assert.equal(validCoordinates({ lat: Number.NaN, lng: 75.8 }), false);
  assert.equal(validCoordinates({ lat: null, lng: 75.8 }), false);

  const zero = distanceKm({ lat: 26.9, lng: 75.8 }, { lat: 26.9, lng: 75.8 });
  assert.equal(zero, 0);
  const delhiJaipur = distanceKm({ lat: 28.6139, lng: 77.209 }, { lat: 26.9124, lng: 75.7873 });
  assert.ok(delhiJaipur > 220 && delhiJaipur < 260, `Expected ~240km, got ${delhiJaipur}`);
});

test('backend/budgetMath computes hints and reports over-budget totals without scaling real estimates', () => {
  const memory = new TripMemory(makePlanRequest({ budget: { amount: 15000, currency: 'INR' } }));
  memory.travel = {
    summary: 'Train from Delhi',
    to_destination: [
      { mode: 'train', from_place: 'Delhi', to_place: 'Jaipur', duration_hours: 4.5, estimated_cost: 4000, notes: '' },
    ],
    local_transport: [],
    tips: [],
  };
  memory.hotels = {
    summary: 'Midrange stay',
    recommendations: [
      { name: 'Heritage Inn', area: 'MI Road', type: 'budget', nights: 2, price_per_night: 4000, total_estimate: 8000, why: '', pros: [], cons: [] },
    ],
  };
  memory.itinerary = {
    summary: 'Three days',
    days: [
      { date: '2026-11-10', theme: 'Day 1', city: 'Jaipur', morning: '', afternoon: '', evening: '', meals: [], places: [], stops: [], estimated_cost: 3333.33, weather_note: '' },
      { date: '2026-11-11', theme: 'Day 2', city: 'Jaipur', morning: '', afternoon: '', evening: '', meals: [], places: [], stops: [], estimated_cost: 3333.33, weather_note: '' },
      { date: '2026-11-12', theme: 'Day 3', city: 'Jaipur', morning: '', afternoon: '', evening: '', meals: [], places: [], stops: [], estimated_cost: 3333.34, weather_note: '' },
    ],
  };

  assert.equal(tripNights(memory), 2);
  assert.equal(selectedTravelCost(memory), 4000);
  assert.equal(selectedLodgingCost(memory), 8000);
  assert.equal(dailyCosts(memory), 10000);
  assert.match(envelopeHint(15000, 'INR', 2, 2), /15000 INR/);
  assert.match(remainingDailyHint(memory), /3000 INR total/);

  // Real estimates (4000 travel + 8000 lodging + 10000 daily = 22000) stay intact and report variance honestly.
  const notes = ['Reduce stay or activity costs before finalizing.'];
  const breakdown = reconcileBudget(memory, notes);

  assert.equal(selectedTravelCost(memory), 4000);
  assert.equal(selectedLodgingCost(memory), 8000);
  assert.equal(dailyCosts(memory), 10000);
  assert.equal(breakdown.total, 22000);
  assert.equal(breakdown.within_budget, false);
  assert.equal(breakdown.variance, 7000);
  assert.equal(breakdown.food + breakdown.activities, dailyCosts(memory));
  assert.equal(breakdown.misc, 0);
  assert.deepEqual(breakdown.suggestions, notes);
});

test('backend/budgetMath distinguishes over-cap variance from an in-budget plan', () => {
  const overCap = new TripMemory(makePlanRequest({ budget: { amount: 3000, currency: 'INR' } }));
  overCap.travel = {
    summary: 'Flight',
    to_destination: [{ mode: 'flight', from_place: 'Delhi', to_place: 'Jaipur', duration_hours: 1, estimated_cost: 5000, notes: '' }],
    local_transport: [],
    tips: [],
  };
  overCap.hotels = {
    summary: 'Hotel',
    recommendations: [{ name: 'Palace View', area: 'Center', type: 'budget', nights: 2, price_per_night: 1500, total_estimate: 3000, why: '', pros: [], cons: [] }],
  };
  overCap.itinerary = {
    summary: 'Short trip',
    days: [{ date: '2026-11-10', theme: 'Arrival', city: 'Jaipur', morning: '', afternoon: '', evening: '', meals: [], places: [], stops: [], estimated_cost: 1000, weather_note: '' }],
  };

  const over = reconcileBudget(overCap);
  assert.equal(over.total, 9000);
  assert.equal(over.within_budget, false);
  assert.equal(over.variance, 6000);

  const withinCap = new TripMemory(makePlanRequest({ budget: { amount: 9000, currency: 'INR' } }));
  withinCap.travel = overCap.travel;
  withinCap.hotels = overCap.hotels;
  withinCap.itinerary = overCap.itinerary;

  const fit = reconcileBudget(withinCap);
  assert.equal(fit.total, 9000);
  assert.equal(fit.within_budget, true);
  assert.equal(fit.variance, 0);
});

test('frontend/daySchedule handles relaxed start, arrival/departure windows, lunch break and catalog fallback coords', () => {
  const catalog = new Map<string, Place>([
    ['fort-1', { id: 'fort-1', name: 'Amber Fort', category: 'fort', lat: 26.9855, lng: 75.8513 } as Place],
    ['palace-2', { id: 'palace-2', name: 'City Palace', category: 'palace', lat: 26.9258, lng: 75.8237 } as Place],
  ]);

  const plan = {
    start_date: '2026-11-10',
    end_date: '2026-11-10',
    request: {
      preferences: {
        pace: 'relaxed',
        constraints: { arrival: '10:30', departure: '17:00' },
      },
    },
  } as unknown as TripPlan;

  const day = {
    date: '2026-11-10',
    morning: '',
    afternoon: '',
    evening: '',
    stops: [
      { name: 'Amber Fort', place_id: 'fort-1', from_catalog: true, lat: null, lng: null, category: 'fort' },
      { name: 'City Palace', place_id: 'palace-2', from_catalog: true, lat: 26.9258, lng: 75.8237, category: 'palace' },
      { name: 'Late Stop', place_id: null, from_catalog: false, lat: null, lng: null, category: 'market' },
    ],
  } as unknown as ItineraryDay;

  assert.equal(clockTime(540), '09:00');
  const result = schedule(plan, day, catalog);
  // Arrival 10:30 -> +60m = 11:30 (690m > relaxed 600m)
  assert.equal(result[0].start, 690);
  assert.equal(result[0].duration, 120); // fort => 120m
  assert.deepEqual(result[0].point, { lat: 26.9855, lng: 75.8513 });
  assert.ok(result[1].km !== undefined && result[1].km > 6);
  // The 17:00 departure leaves only until 15:30. Skipped visits use no time.
  assert.equal(result[1].conflict, 'Outside available time');
  assert.equal(result[1].start, null);
  assert.equal(result[1].transfer, 0);
  assert.equal(result[1].breakTime, 0);
  assert.equal(result[2].start, null);

  // A later departure allows the palace visit and a single lunch break.
  const later = schedule({
    ...plan,
    request: {
      ...plan.request,
      preferences: {
        ...plan.request!.preferences,
        constraints: { arrival: '10:30', departure: '19:00' },
      },
    },
  } as TripPlan, day, catalog);
  assert.equal(later[1].breakTime, 45);
  assert.equal(later[1].start, 810 + later[1].transfer + 45);
  assert.equal(later[2].conflict, 'Outside available time');
});

test('frontend/itineraryStops extracts city and capped stops cleanly', () => {
  assert.equal(cityForDay({ city: '  Udaipur  ', morning: '', afternoon: '', evening: '' } as ItineraryDay, 'Jaipur, India'), 'Udaipur');
  assert.equal(cityForDay({ city: '', morning: '', afternoon: '', evening: '' } as ItineraryDay, 'Jaipur, Rajasthan'), 'Jaipur');

  const explicit = placesForDay({
    places: ['Amber Fort', 'Amber Fort', 'Hawa Mahal', 'Bapu Bazar', 'Nahargarh', 'Jantar Mantar', 'Albert Hall', 'Birla Mandir'],
    morning: '',
    afternoon: '',
    evening: '',
  } as ItineraryDay);
  assert.equal(explicit.length, 6);

  const extracted = placesForDay({
    places: [],
    morning: 'Hawa Mahal facade, early walk.',
    afternoon: 'City Palace Tour: courtyards.',
    evening: 'lowercase note only',
  } as ItineraryDay);
  assert.deepEqual(extracted, ['Hawa Mahal facade', 'City Palace Tour']);
});

test('frontend/passportFormat formats distances, dates, policy non-coordinate notice and rejection copy', () => {
  assert.equal(formatDistance(-5), '0 m');
  assert.equal(formatDistance(42.4), '42 m');
  assert.equal(formatDistance(1240), '1.2 km');
  assert.equal(formatDistance(12400), '12 km');
  assert.equal(formatDateTime('not-a-date'), '');

  const policy = policyText({
    version: 'v0-provisional',
    provisional: true,
    method: 'gps',
    radiusM: 250,
    maxAccuracyM: 100,
    repeatWindowH: 12,
  });
  assert.match(policy, /250 m/);
  assert.match(policy, /100 m/);
  assert.match(policy, /not your coordinates/);
  assert.match(policy, /provisional/);

  assert.equal(
    visitStatusText({ id: 'v1', placeId: 'p1', status: 'verified', rejectReason: null, distanceM: 40, visitedAt: '' }),
    'Verified · about 40 m away'
  );
  assert.equal(
    visitStatusText({ id: 'v2', placeId: 'p1', status: 'rejected', rejectReason: 'too_far', distanceM: 1200, visitedAt: '' }),
    'Not counted · too far (about 1.2 km away)'
  );
  assert.equal(
    visitStatusText({ id: 'v3', placeId: 'p1', status: 'rejected', rejectReason: 'low_accuracy', distanceM: null, visitedAt: '' }),
    'Not counted · location not precise enough'
  );
});

test('frontend/Safarnama & ManualPassport validate boundaries and neutralize HTML export XSS', () => {
  const storage = memoryStorage();
  const entry: JournalEntry = {
    id: 'mem-1',
    place: '<script>alert(1)</script> Hawa Mahal',
    date: '2026-11-10',
    note: 'Seen "sunrise" & sandstone lattice <img onerror=alert(1)>',
    updatedAt: '2026-11-10T09:00:00.000Z',
    photos: [{ dataUrl: 'data:image/jpeg;base64,AAAA', caption: '<b>Facade</b>' }],
  };
  saveJournalEntry(storage, entry);
  assert.equal(readJournal(storage).length, 1);

  const html = journalHTML(readJournal(storage));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('<b>Facade</b>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;Facade&lt;/b&gt;'));
  assert.ok(storage.getItem(JOURNAL_KEY)?.includes('mem-1'));

  deleteJournalEntry(storage, 'mem-1');
  assert.equal(readJournal(storage).length, 0);

  // Manual passport CRUD & corrupt storage preservation
  const placeUuid = '11111111-1111-4111-8111-111111111111';
  const added = updateManualPassport(storage, { id: placeUuid, name: 'Amber Fort', region: 'Rajasthan' });
  assert.equal(added.length, 1);
  // Deduplicates same id
  const deduped = updateManualPassport(storage, { id: placeUuid, name: 'Amber Fort', region: 'Rajasthan' });
  assert.equal(deduped.length, 1);
  assert.equal(readManualPassport(storage).length, 1);
  // Corrupt storage throws without wiping raw value
  storage.setItem(PASSPORT_KEY, '{corrupt');
  assert.throws(() => readManualPassport(storage), /preserved/);
  assert.equal(storage.getItem(PASSPORT_KEY), '{corrupt');
});
