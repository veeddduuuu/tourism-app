import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchCatalogPlace, type CatalogPlace } from '../services/catalogMatch';
import { groundDay, groundingStats } from './grounding';
import { itineraryDaySchema } from './types';

const place = (ref: string, name: string, category = 'heritage'): CatalogPlace => ({
  ref,
  id: `id-${ref}`,
  name,
  category,
  city: 'Jaipur',
  cityId: 'city-jaipur',
  brief: '',
  lat: 26.9,
  lng: 75.8,
  rating: 4.5,
});

const catalog = [
  place('P1', 'Hawa Mahal'),
  place('P2', 'Amber Fort', 'fort'),
  place('P3', 'City Palace, Jaipur'),
  place('P4', 'Albert Hall Museum', 'museum'),
];

test('matchCatalogPlace: exact, punctuation and containment', () => {
  assert.equal(matchCatalogPlace('hawa mahal', catalog)?.ref, 'P1');
  assert.equal(matchCatalogPlace('The Amber Fort', catalog)?.ref, 'P2');
  assert.equal(matchCatalogPlace('City Palace', catalog)?.ref, 'P3');
  assert.equal(matchCatalogPlace('Albert Hall', catalog)?.ref, 'P4');
});

test('matchCatalogPlace: vague names do not match', () => {
  assert.equal(matchCatalogPlace('Fort', catalog), null);
  assert.equal(matchCatalogPlace('Johari Bazaar', catalog), null);
  assert.equal(matchCatalogPlace('', catalog), null);
});

test('groundDay: refs + names resolve, improvised stops flagged non-catalog', () => {
  const day = itineraryDaySchema.parse({
    date: '2026-10-12',
    places: ['Hawa Mahal', 'Johari Bazaar', 'city palace'],
    place_refs: ['P2', 'P99'],
  });
  const grounded = groundDay(day, catalog);
  assert.deepEqual(
    grounded.stops.map((s) => [s.name, s.from_catalog]),
    [
      ['Hawa Mahal', true],
      ['Johari Bazaar', false],
      ['City Palace, Jaipur', true],
      ['Amber Fort', true],
    ]
  );
  assert.equal(grounded.stops[3].place_id, 'id-P2');
  assert.deepEqual(grounded.places, grounded.stops.map((s) => s.name));
  assert.equal('place_refs' in grounded, false);
  // Still valid against the planner schema.
  assert.ok(itineraryDaySchema.safeParse(grounded).success);
});

test('groundDay: duplicate ref + name collapse into one stop', () => {
  const day = itineraryDaySchema.parse({
    date: '2026-10-12',
    places: ['Amber Fort'],
    place_refs: ['p2'],
  });
  assert.equal(groundDay(day, catalog).stops.length, 1);
});

test('groundingStats reports the catalog ratio', () => {
  const days = [
    groundDay(itineraryDaySchema.parse({ date: 'a', places: ['Hawa Mahal', 'Nowhere Cafe'] }), catalog),
    groundDay(itineraryDaySchema.parse({ date: 'b', places: ['Amber Fort', 'Albert Hall Museum'] }), catalog),
  ];
  const stats = groundingStats({ summary: '', days }, catalog, ['Jaipur'], true);
  assert.equal(stats.named_stops, 4);
  assert.equal(stats.catalog_stops, 3);
  assert.equal(stats.catalog_ratio, 0.75);
  assert.equal(stats.target_ratio, 0.6);
  assert.equal(stats.meets_target, true);
});

test('groundingStats misses the target below 60% or with grounding off', () => {
  const days = [
    groundDay(itineraryDaySchema.parse({ date: 'a', places: ['Hawa Mahal', 'Nowhere Cafe'] }), catalog),
    groundDay(itineraryDaySchema.parse({ date: 'b', places: ['Some Dhaba', 'Old Market'] }), catalog),
  ];
  const low = groundingStats({ summary: '', days }, catalog, ['Jaipur'], true);
  assert.equal(low.catalog_ratio, 0.25);
  assert.equal(low.meets_target, false);

  const off = groundingStats({ summary: '', days }, [], [], false);
  assert.equal(off.meets_target, false);
});

test('groundDay resolves an ambiguous landmark by the day city or leaves it unlinked', () => {
  const candidates = [
    place('P1', 'City Palace, Jaipur'),
    { ...place('P2', 'City Palace, Udaipur'), city: 'Udaipur' },
  ];
  const day = itineraryDaySchema.parse({ date: '2026-11-12', places: ['City Palace'] });
  assert.equal(groundDay(day, candidates).stops[0].place_id, null);
  assert.equal(groundDay({ ...day, city: 'Udaipur' }, candidates).stops[0].place_id, 'id-P2');
});
