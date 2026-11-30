import { test } from 'node:test';
import assert from 'node:assert/strict';
import { owningCity, type CityCircle } from './assign';

// Radii from content/cities.json; these two pairs overlap.
const circles: CityCircle[] = [
  { name: 'Pushkar', lat: 26.4897, lng: 74.5511, radiusKm: 8 },
  { name: 'Ajmer', lat: 26.4499, lng: 74.6399, radiusKm: 10 },
  { name: 'Rishikesh', lat: 30.0869, lng: 78.2676, radiusKm: 12 },
  { name: 'Haridwar', lat: 29.9457, lng: 78.1642, radiusKm: 10 },
];

test('overlap: a point inside both radii goes to the nearer city', () => {
  // Ana Sagar lake, ~3 km from Ajmer centre and ~7.5 km from Pushkar.
  assert.equal(owningCity({ lat: 26.473, lng: 74.626 }, circles)?.name, 'Ajmer');
  // Between Haridwar and Rishikesh, nearer Rishikesh.
  assert.equal(owningCity({ lat: 30.04, lng: 78.24 }, circles)?.name, 'Rishikesh');
  // Har Ki Pauri, Haridwar.
  assert.equal(owningCity({ lat: 29.9558, lng: 78.1712 }, circles)?.name, 'Haridwar');
});

test('a point inside only one radius stays with that city', () => {
  // Pushkar lake ghats.
  assert.equal(owningCity({ lat: 26.4875, lng: 74.5545 }, circles)?.name, 'Pushkar');
});

test('a point outside every radius has no owner', () => {
  assert.equal(owningCity({ lat: 27.0, lng: 75.0 }, circles), null);
});
