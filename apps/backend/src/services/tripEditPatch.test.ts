import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogPlace } from './catalogMatch';
import { applyPatch, tripEditPatchSchema, validatePatch } from './tripEditPatch';
import { groundItinerary } from '../tripPlanner/grounding';
import { itineraryPlanSchema, type ItineraryPlan } from '../tripPlanner/types';

const place = (ref: string, name: string, category: string): CatalogPlace => ({
  ref,
  id: `id-${ref}`,
  name,
  category,
  city: 'Jaipur',
  cityId: 'c1',
  brief: '',
  lat: 26.9,
  lng: 75.8,
  rating: 4.4,
});

const catalog = [
  place('P1', 'Amber Fort', 'fort'),
  place('P2', 'Hawa Mahal', 'heritage'),
  place('P3', 'Birla Mandir', 'temple'),
  place('P4', 'Galtaji Temple', 'temple'),
  place('P5', 'Albert Hall Museum', 'museum'),
];

function demoTrip(): ItineraryPlan {
  return groundItinerary(
    itineraryPlanSchema.parse({
      summary: '3 days in Jaipur',
      days: [
        {
          date: '2026-10-12',
          theme: 'Forts and palaces',
          city: 'Jaipur',
          morning: 'Amber Fort elephant ramp walk',
          afternoon: 'Hawa Mahal and Johari Bazaar',
          evening: 'Chokhi Dhani dinner',
          meals: ['Dal baati', 'Lassi'],
          places: ['Amber Fort', 'Hawa Mahal', 'Johari Bazaar'],
          estimated_cost: 6000,
        },
        {
          date: '2026-10-13',
          theme: 'Packed city tour',
          city: 'Jaipur',
          morning: 'City Palace and Jantar Mantar',
          afternoon: 'Albert Hall Museum',
          evening: 'Nahargarh sunset',
          places: ['City Palace', 'Jantar Mantar', 'Albert Hall Museum', 'Nahargarh Fort'],
          estimated_cost: 5000,
        },
        {
          date: '2026-10-14',
          theme: 'Markets',
          city: 'Jaipur',
          morning: 'Bapu Bazaar shopping',
          afternoon: 'Rajasthali emporium',
          evening: 'Rooftop dinner',
          places: ['Bapu Bazaar'],
          estimated_cost: 4500,
        },
      ],
    }),
    catalog
  );
}

const parsePatch = (raw: unknown) => tripEditPatchSchema.parse(raw);

function applyOk(trip: ItineraryPlan, raw: unknown) {
  const patch = parsePatch(raw);
  assert.deepEqual(validatePatch(patch, trip.days.length), []);
  return applyPatch(trip, patch, catalog);
}

test('intent: pace — make day 2 lighter', () => {
  const trip = demoTrip();
  const { itinerary, changedDays } = applyOk(trip, {
    status: 'applied',
    reply: 'Day 2 is lighter now.',
    days: [
      {
        day_index: 1,
        morning: 'Slow breakfast, then City Palace',
        afternoon: 'Rest at the hotel',
        evening: 'Short walk near Albert Hall Museum',
        places: ['City Palace', 'Albert Hall Museum'],
      },
    ],
  });
  assert.deepEqual(changedDays, [1]);
  assert.equal(itinerary.days[1].places.length, 2);
  assert.equal(itinerary.days[1].stops.find((s) => s.name === 'Albert Hall Museum')?.from_catalog, true);
  assert.equal(itinerary.days[1].date, '2026-10-13');
});

test('intent: interest mix — more temples', () => {
  const { itinerary } = applyOk(demoTrip(), {
    status: 'applied',
    reply: 'Swapped markets for temples on day 3.',
    days: [
      {
        day_index: 2,
        theme: 'Temples of Jaipur',
        morning: 'Birla Mandir aarti',
        afternoon: 'Galtaji Temple and its monkeys',
        places: ['Birla Mandir', 'Galtaji Temple'],
      },
    ],
  });
  const day = itinerary.days[2];
  assert.equal(day.theme, 'Temples of Jaipur');
  assert.deepEqual(day.stops.map((s) => s.category), ['temple', 'temple']);
  assert.equal(day.evening, 'Rooftop dinner'); // untouched field kept
});

test('intent: cut cost', () => {
  const { itinerary } = applyOk(demoTrip(), {
    status: 'applied',
    reply: 'Cheaper food on day 1.',
    days: [{ day_index: 0, evening: 'Street food at Masala Chowk', estimated_cost: '3200.456' }],
  });
  assert.equal(itinerary.days[0].estimated_cost, 3200.46);
  assert.equal(itinerary.days[1].estimated_cost, 5000);
});

test('intent: swap day theme (reorder days, dates stay put)', () => {
  const trip = demoTrip();
  const { itinerary, changedDays } = applyOk(trip, {
    status: 'applied',
    reply: 'Markets first, forts last.',
    reorder: [2, 1, 0],
  });
  assert.deepEqual(changedDays, [0, 2]);
  assert.equal(itinerary.days[0].theme, 'Markets');
  assert.equal(itinerary.days[0].date, '2026-10-12');
  assert.equal(itinerary.days[2].theme, 'Forts and palaces');
  assert.equal(itinerary.days[2].date, '2026-10-14');
});

test('intent: remove stop keeps other stops grounded', () => {
  const { itinerary } = applyOk(demoTrip(), {
    status: 'applied',
    reply: 'Skipped the fort.',
    days: [
      {
        day_index: 0,
        morning: 'Late breakfast and Hawa Mahal photos',
        places: ['Hawa Mahal', 'Johari Bazaar'],
      },
    ],
  });
  const names = itinerary.days[0].stops.map((s) => s.name);
  assert.deepEqual(names, ['Hawa Mahal', 'Johari Bazaar']);
  assert.equal(itinerary.days[0].stops[0].place_id, 'id-P2');
});

test('kept stops stay grounded even without a fresh catalog', () => {
  const trip = demoTrip();
  const patch = parsePatch({
    status: 'applied',
    reply: 'ok',
    days: [{ day_index: 0, places: ['Hawa Mahal'] }],
  });
  const { itinerary } = applyPatch(trip, patch, []);
  assert.equal(itinerary.days[0].stops[0].from_catalog, true);
});

test('invalid patches are rejected before apply', () => {
  const n = demoTrip().days.length;
  const cases: Array<[unknown, RegExp]> = [
    [{ status: 'applied', reply: 'x', days: [{ day_index: 5, theme: 'x' }] }, /outside/],
    [{ status: 'applied', reply: 'x', days: [{ day_index: 0, estimated_cost: -10 }] }, /non-negative/],
    [{ status: 'applied', reply: 'x', reorder: [0, 0, 1] }, /reorder/],
    [{ status: 'applied', reply: 'x', days: [{ day_index: 0 }] }, /no fields/],
    [{ status: 'applied', reply: 'x' }, /changes nothing/],
    [
      { status: 'applied', reply: 'x', days: [{ day_index: 1, theme: 'a' }, { day_index: 1, theme: 'b' }] },
      /twice/,
    ],
  ];
  for (const [raw, pattern] of cases) {
    const errors = validatePatch(parsePatch(raw), n);
    assert.ok(errors.some((e) => pattern.test(e)), `${JSON.stringify(raw)} → ${errors}`);
  }
});

test('malformed model output fails schema parsing', () => {
  assert.equal(tripEditPatchSchema.safeParse({ status: 'yolo', reply: 'x' }).success, false);
  assert.equal(tripEditPatchSchema.safeParse({ status: 'applied' }).success, false);
  assert.equal(
    tripEditPatchSchema.safeParse({ status: 'applied', reply: 'x', days: [{ day_index: 0, theme: '' }] })
      .success,
    false
  );
});

test('apply never mutates the stored itinerary', () => {
  const trip = demoTrip();
  const snapshot = JSON.stringify(trip);
  applyOk(trip, {
    status: 'applied',
    reply: 'x',
    reorder: [1, 0, 2],
    days: [{ day_index: 0, theme: 'Changed', places: ['Birla Mandir'] }],
  });
  assert.equal(JSON.stringify(trip), snapshot);
});

test('unknown keys such as date are stripped from day patches', () => {
  const patch = parsePatch({
    status: 'applied',
    reply: 'x',
    days: [{ day_index: 0, date: '1999-01-01', theme: 'New' }],
  });
  const { itinerary } = applyPatch(demoTrip(), patch, catalog);
  assert.equal(itinerary.days[0].date, '2026-10-12');
});
