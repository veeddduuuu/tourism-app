import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatOsmAddress,
  mapOsmItemToListing,
  parseOsmBookingUrl,
  parseOsmOpenNow,
  parseOsmPriceLevel,
  parseOsmRating,
  OpenStreetMapListingsProvider,
  type OsmNominatimItem,
} from './osmProvider';
import type { ListingQuery } from './listings';

test('parseOsmPriceLevel respects explicit stars, keywords, and fallbacks', () => {
  assert.deepEqual(parseOsmPriceLevel('Hotel Luxury', 'hotel', { stars: '5' }), { level: 4, text: '₹₹₹₹' });
  assert.deepEqual(parseOsmPriceLevel('Budget Stay', 'hotel', { stars: '1' }), { level: 1, text: '₹' });
  assert.deepEqual(parseOsmPriceLevel('Taj Rambagh Palace', 'hotel', null), { level: 4, text: '₹₹₹₹' });
  assert.deepEqual(parseOsmPriceLevel('Zostel Backpacker Hostel', 'hostel', null), { level: 1, text: '₹' });
  assert.deepEqual(parseOsmPriceLevel('Sharma Dhaba', 'restaurant', null), { level: 1, text: '₹' });
  assert.deepEqual(parseOsmPriceLevel('Standard Residency', 'hotel', null), { level: 2, text: '₹₹' });
});

test('parseOsmRating never confuses hotel classification with review rating', () => {
  assert.equal(parseOsmRating({ stars: '4.5' }), null);
  assert.equal(parseOsmRating({ rating: '3.8' }), 3.8);
  assert.equal(parseOsmRating({ stars: 'invalid' }), null);
  assert.equal(parseOsmRating(null), null);
});

test('parseOsmOpenNow detects 24/7 hours', () => {
  assert.equal(parseOsmOpenNow({ opening_hours: '24/7' }), true);
  assert.equal(parseOsmOpenNow({ opening_hours: 'Mo-Su 24/7' }), true);
  assert.equal(parseOsmOpenNow({ opening_hours: '09:00-18:00' }), null);
  assert.equal(parseOsmOpenNow(null), null);
});

test('parseOsmBookingUrl uses website or OpenStreetMap permalink', () => {
  const itemWithWeb: OsmNominatimItem = {
    place_id: 1,
    osm_type: 'node',
    osm_id: 12345,
    lat: '26.91',
    lon: '75.78',
    class: 'tourism',
    type: 'hotel',
    name: 'Hotel Pink',
    display_name: 'Hotel Pink, Jaipur',
    extratags: { website: 'www.hotelpink.com' },
  };
  assert.equal(parseOsmBookingUrl(itemWithWeb), 'https://www.hotelpink.com');

  const itemNoWeb: OsmNominatimItem = {
    ...itemWithWeb,
    extratags: null,
  };
  assert.equal(parseOsmBookingUrl(itemNoWeb), 'https://www.openstreetmap.org/node/12345');
});

test('formatOsmAddress constructs a readable address string', () => {
  const item: OsmNominatimItem = {
    place_id: 1,
    osm_type: 'node',
    osm_id: 100,
    lat: '26.91',
    lon: '75.78',
    class: 'tourism',
    type: 'hotel',
    name: 'Hotel Jai',
    display_name: 'Hotel Jai, MI Road, Bani Park, Jaipur, Rajasthan, 302001, India',
    address: {
      road: 'MI Road',
      suburb: 'Bani Park',
      city: 'Jaipur',
      state: 'Rajasthan',
      postcode: '302001',
    },
  };
  assert.equal(formatOsmAddress(item), 'MI Road, Bani Park, Jaipur, Rajasthan, 302001');
});

test('mapOsmItemToListing correctly computes distance and applies filters', () => {
  const item: OsmNominatimItem = {
    place_id: 1,
    osm_type: 'node',
    osm_id: 101,
    lat: '26.9124',
    lon: '75.7872',
    class: 'tourism',
    type: 'hotel',
    name: 'Palace Hotel',
    display_name: 'Palace Hotel, Jaipur',
    extratags: { stars: '4' },
  };

  const query: ListingQuery = {
    kind: 'hotel',
    city: 'Jaipur',
    lat: 26.9124,
    lng: 75.7872,
    radiusKm: 10,
    page: 1,
    limit: 20,
  };

  const listing = mapOsmItemToListing(item, query, 26.9124, 75.7872);
  assert.ok(listing);
  assert.equal(listing.id, 'open_street_map:node:101');
  assert.equal(listing.name, 'Palace Hotel');
  assert.equal(listing.distanceKm, 0);
  assert.equal(listing.priceLevel, null);
  assert.equal(listing.priceText, null);
  assert.equal(listing.rating, null);

  // Unknown review rating cannot satisfy a minimum rating filter
  const ratingFiltered = mapOsmItemToListing(item, { ...query, minRating: 4.5 }, 26.9124, 75.7872);
  assert.equal(ratingFiltered, null);

  // Unknown actual prices cannot satisfy a maximum price filter
  const priceFiltered = mapOsmItemToListing(item, { ...query, maxPriceLevel: 2 }, 26.9124, 75.7872);
  assert.equal(priceFiltered, null);

  // Filter: radiusKm 0.0001 (farther than distance) -> excluded
  const radiusFiltered = mapOsmItemToListing(
    { ...item, lat: '27.0000', lon: '76.0000' },
    { ...query, radiusKm: 1 },
    26.9124,
    75.7872
  );
  assert.equal(radiusFiltered, null);
});

test('OpenStreetMapListingsProvider has correct provider metadata', () => {
  const provider = new OpenStreetMapListingsProvider();
  assert.equal(provider.id, 'open_street_map');
  assert.ok(provider.attribution.includes('OpenStreetMap'));
  assert.deepEqual(provider.kinds, ['hotel', 'restaurant']);
});
