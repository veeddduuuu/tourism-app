import assert from 'node:assert/strict';
import test from 'node:test';
import { nearestFacilities, tilesAround } from './tripNearby';

const origin = { lat: 26.9239, lng: 75.8267 };
const atm = { name: 'Old City ATM', category: 'atm' as const, lng: origin.lng };
test('nearby selects the right category, sorts by distance and enforces 5 km', () => {
  const list = nearestFacilities([
    { ...atm, id: 'far', lat: origin.lat + 0.042 },
    { ...atm, id: 'outside', lat: origin.lat + 0.046 },
    { ...atm, id: 'near', lat: origin.lat + 0.001 },
    { ...atm, id: 'near', lat: origin.lat + 0.001 },
    { ...atm, id: 'bank', category: 'bank', lat: origin.lat },
    { ...atm, id: 'invalid', lat: NaN },
  ], origin, 'atm');
  assert.deepEqual(list.items.map(({ id }) => id), ['near', 'far']);
  assert.equal(list.radiusKm, 5);
  assert.ok(list.items[1].distanceKm < 5);
});

test('the tile cover wraps the antimeridian and keeps nearby requests bounded', () => {
  assert.equal(tilesAround(origin).length <= 36, true);
  const meridian = tilesAround({ lat: 20, lng: 179.999 });
  assert.ok(meridian.some(({ x }) => x === 0));
  assert.ok(meridian.some(({ x }) => x === 16383));
});
