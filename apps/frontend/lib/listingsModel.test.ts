import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CatalogCity, Listing, ListingsResponse } from '../services/contracts';
import {
  buildComparisonEntries,
  detectSupportedFilters,
  overnightRelevance,
  providerLimitationSummary,
  resolveListingsCenter,
  suggestCities,
} from './listingsModel';

const makeListing = (overrides: Partial<Listing> = {}): Listing => ({
  id: 'open_street_map:node:1',
  provider: 'open_street_map',
  externalId: 'node:1',
  kind: 'hotel',
  name: 'Heritage Haveli',
  address: 'MI Road, Jaipur',
  lat: 26.9124,
  lng: 75.7872,
  distanceKm: 1.4,
  rating: null,
  ratingCount: null,
  priceLevel: null,
  priceText: null,
  openNow: null,
  imageUrl: null,
  imageCredit: null,
  bookingUrl: 'https://www.openstreetmap.org/node/1',
  ...overrides,
});

test('detectSupportedFilters hides unsupported rating, price, cuisine and amenity filters', () => {
  const osmItems = [makeListing(), makeListing({ id: 'open_street_map:node:2', name: 'City Inn' })];
  const hotelsSupport = detectSupportedFilters('hotels', osmItems, {
    minRating: null,
    maxPrice: null,
    openNow: false,
  });
  assert.equal(hotelsSupport.distance, true);
  assert.equal(hotelsSupport.rating, false);
  assert.equal(hotelsSupport.price, false);
  assert.equal(hotelsSupport.opening, false);
  assert.equal(hotelsSupport.cuisine, false);
  assert.equal(hotelsSupport.amenities, false);
  assert.ok(hotelsSupport.unavailableLabels.includes('Prices'));
  assert.ok(hotelsSupport.unavailableLabels.includes('Cuisine'));

  const pricedRated = [makeListing({ rating: 4.3, priceLevel: 2 })];
  const restaurantSupport = detectSupportedFilters('restaurants', pricedRated, {
    minRating: null,
    maxPrice: null,
    openNow: false,
  });
  assert.equal(restaurantSupport.rating, true);
  assert.equal(restaurantSupport.price, true);
  assert.equal(restaurantSupport.opening, true);
});

test('overnightRelevance never implies room availability or live reservations', () => {
  const hotel = makeListing({ distanceKm: 1.2, openNow: null });
  const note = overnightRelevance(hotel, 'hotels');
  assert.match(note.distanceNote, /Central location/);
  assert.match(note.hoursNote, /unknown/i);
  assert.match(note.availabilityNote, /No live room availability/i);

  const farHotel = makeListing({ distanceKm: 11.5, openNow: true });
  const farNote = overnightRelevance(farHotel, 'hotels');
  assert.match(farNote.distanceNote, /Outskirts/);
  assert.match(farNote.hoursNote, /24\/7/);
});

test('buildComparisonEntries preserves missing prices and ratings without fabrication', () => {
  const rows = buildComparisonEntries(
    [
      makeListing({ id: 'a', name: 'Haveli One', distanceKm: 0.8 }),
      makeListing({ id: 'b', name: 'Haveli Two', distanceKm: 4.5, priceLevel: 2, rating: 4.1, ratingCount: 18 }),
    ],
    'hotels',
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.price, 'Price not listed');
  assert.equal(rows[0]?.rating, 'Unrated');
  assert.equal(rows[1]?.price, '₹₹');
  assert.equal(rows[1]?.rating, '4.1 (18)');
});

test('resolveListingsCenter uses GPS, catalog city, or geocoded results and returns null when unknown', () => {
  const cities: CatalogCity[] = [
    { id: 'c-pune', name: 'Pune', stateName: 'Maharashtra', lat: '18.52043', lng: '73.856744', placeCount: 12 },
  ];
  assert.deepEqual(resolveListingsCenter({ mode: 'near', lat: 18.5, lng: 73.8 }, cities, []), {
    lat: 18.5,
    lng: 73.8,
    label: 'your selected location',
  });
  assert.deepEqual(resolveListingsCenter({ mode: 'city', city: 'Pune' }, cities, []), {
    lat: 18.52043,
    lng: 73.856744,
    label: 'Pune',
  });
  assert.equal(resolveListingsCenter({ mode: 'city', city: 'UnknownTown' }, cities, []), null);
});

test('suggestCities prioritizes trip destination and selected state', () => {
  const cities: CatalogCity[] = [
    { id: '1', name: 'Jaipur', stateName: 'Rajasthan', lat: '26.9', lng: '75.7', placeCount: 18 },
    { id: '2', name: 'Pune', stateName: 'Maharashtra', lat: '18.5', lng: '73.8', placeCount: 12 },
    { id: '3', name: 'Mumbai', stateName: 'Maharashtra', lat: '19.0', lng: '72.8', placeCount: 18 },
  ];
  const suggested = suggestCities('', cities, 'Maharashtra', 'Pune', 3);
  assert.deepEqual(
    suggested.map((c) => c.name),
    ['Pune', 'Mumbai', 'Jaipur'],
  );
});

test('providerLimitationSummary reports absent prices and ratings accurately', () => {
  const response: ListingsResponse = {
    data: [makeListing()],
    provider: 'open_street_map',
    attribution: 'Data © OpenStreetMap contributors',
    cached: false,
    fetchedAt: '2026-12-19T10:00:00.000Z',
    ageS: 0,
    stale: false,
  };
  const summary = providerLimitationSummary(response);
  assert.match(summary, /Open Street Map/);
  assert.match(summary, /prices/);
  assert.match(summary, /live availability/);
});
