import type { NearbyCategory } from '@aaroh/shared';
import type { CatalogCity, Listing, ListingKind, ListingsResponse } from '../services/contracts';
import { distanceLabel, priceLabel, providerLabel, ratingLabel } from '../components/listings/format';

export type SearchTarget =
  | { mode: 'city'; city: string }
  | { mode: 'near'; lat: number; lng: number };

export interface ActiveListingFilters {
  minRating: number | null;
  maxPrice: number | null;
  openNow: boolean;
}

export interface SupportedFilterSet {
  distance: true;
  rating: boolean;
  price: boolean;
  opening: boolean;
  cuisine: false;
  amenities: false;
  unavailableLabels: string[];
}

export interface OvernightNote {
  distanceNote: string;
  hoursNote: string;
  availabilityNote: string;
}

export interface ComparisonEntry {
  id: string;
  name: string;
  distance: string;
  price: string;
  rating: string;
  hours: string;
  address: string;
  overnightNote: string;
  provider: string;
}

export interface ListingsCenter {
  lat: number;
  lng: number;
  label: string;
}

export const ESSENTIAL_CATEGORIES: ReadonlyArray<{
  id: NearbyCategory;
  label: string;
  hint: string;
}> = [
  { id: 'hospital', label: 'Hospitals', hint: 'Medical clinics and hospitals within 5 km' },
  { id: 'atm', label: 'ATMs', hint: 'Cash machines within 5 km' },
  { id: 'bank', label: 'Banks', hint: 'Bank branches within 5 km' },
  { id: 'fuel', label: 'Petrol pumps', hint: 'Fuel stations within 5 km' },
];

/**
 * Only expose filters backed by real provider data (or already-active selections
 * so the user can always clear them).
 */
export function detectSupportedFilters(
  kind: ListingKind,
  items: Listing[] | null,
  active: ActiveListingFilters,
): SupportedFilterSet {
  const hasRatings = Boolean(items?.some((item) => item.rating != null));
  const hasPrices = Boolean(items?.some((item) => item.priceLevel != null || Boolean(item.priceText)));
  const rating = active.minRating !== null || hasRatings;
  const price = active.maxPrice !== null || hasPrices;
  const opening = kind === 'restaurants';

  const unavailableLabels = [
    ...(!rating ? ['Verified ratings'] : []),
    ...(!price ? ['Prices'] : []),
    'Cuisine',
    'Amenities',
    ...(kind === 'hotels' ? ['Check-in / room availability'] : []),
  ];

  return {
    distance: true,
    rating,
    price,
    opening,
    cuisine: false,
    amenities: false,
    unavailableLabels,
  };
}

/**
 * Factual overnight stay or dining relevance derived strictly from returned
 * distance, hours, and provider limits — never implying room availability.
 */
export function overnightRelevance(listing: Listing, kind: ListingKind): OvernightNote {
  let distanceNote: string;
  if (listing.distanceKm == null || !Number.isFinite(listing.distanceKm)) {
    distanceNote = 'Distance from city center unknown';
  } else if (listing.distanceKm <= 2) {
    distanceNote =
      kind === 'hotels'
        ? 'Central location · easy for overnight walks and morning starts'
        : 'Central location · quick to reach on foot';
  } else if (listing.distanceKm <= 7) {
    distanceNote =
      kind === 'hotels'
        ? 'Mid-distance · plan 15–30 min local transit'
        : 'Mid-distance · plan a short local ride';
  } else {
    distanceNote =
      kind === 'hotels'
        ? 'Outskirts · check evening transit before staying overnight'
        : 'Outskirts · check return transport';
  }

  let hoursNote: string;
  if (listing.openNow === true) {
    hoursNote =
      kind === 'hotels'
        ? 'Listed 24/7 access · confirm check-in desk locally'
        : 'Listed 24/7 · confirm kitchen hours locally';
  } else if (listing.openNow === false) {
    hoursNote = 'Listed closed · confirm hours locally';
  } else {
    hoursNote =
      kind === 'hotels'
        ? 'Check-in & desk hours unknown · confirm directly'
        : 'Dining hours unknown · confirm locally';
  }

  return {
    distanceNote,
    hoursNote,
    availabilityNote:
      kind === 'hotels'
        ? 'No live room availability or reservation shown.'
        : 'No live table availability or reservation shown.',
  };
}

/** Format 2–3 selected listings for honest side-by-side comparison. */
export function buildComparisonEntries(
  listings: Listing[],
  kind: ListingKind,
  fallbackProvider?: string,
): ComparisonEntry[] {
  return listings.map((listing) => {
    const distance = distanceLabel(listing.distanceKm)?.text ?? 'Distance unknown';
    const price = priceLabel(listing)?.text ?? 'Price not listed';
    const rating =
      listing.rating != null ? ratingLabel(listing.rating, listing.ratingCount).text : 'Unrated';
    const hours =
      listing.openNow == null
        ? 'Hours unknown'
        : listing.openNow
          ? 'Listed 24/7 · confirm locally'
          : 'Listed closed · confirm locally';
    const note = overnightRelevance(listing, kind);
    return {
      id: listing.id,
      name: listing.name,
      distance,
      price,
      rating,
      hours,
      address: listing.address?.trim() || 'Address not listed',
      overnightNote: note.distanceNote,
      provider: providerLabel(listing.provider || fallbackProvider || ''),
    };
  });
}

/** Resolve real coordinates for Nearby Essentials & Map centering without guessing. */
export function resolveListingsCenter(
  target: SearchTarget | null,
  cities: CatalogCity[],
  listings: Listing[],
): ListingsCenter | null {
  if (target?.mode === 'near') {
    return { lat: target.lat, lng: target.lng, label: 'your selected location' };
  }
  if (target?.mode === 'city') {
    const match = cities.find((c) => c.name.toLowerCase() === target.city.trim().toLowerCase());
    if (match && match.lat && match.lng) {
      const lat = Number(match.lat);
      const lng = Number(match.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng, label: match.name };
      }
    }
  }
  const geocoded = listings.filter(
    (item): item is Listing & { lat: number; lng: number } =>
      item.lat != null && item.lng != null && Number.isFinite(item.lat) && Number.isFinite(item.lng),
  );
  if (geocoded.length > 0) {
    const lat = geocoded.reduce((sum, item) => sum + item.lat, 0) / geocoded.length;
    const lng = geocoded.reduce((sum, item) => sum + item.lng, 0) / geocoded.length;
    return {
      lat,
      lng,
      label: target?.mode === 'city' ? target.city : 'listed places',
    };
  }
  return null;
}

/** Suggest catalog cities, prioritizing active trip destination or chosen state. */
export function suggestCities(
  query: string,
  cities: CatalogCity[],
  preferredState: string | null,
  tripDestination: string | null,
  limit: number = 6,
): CatalogCity[] {
  const q = query.trim().toLowerCase();
  const destLower = tripDestination?.trim().toLowerCase() || '';
  const stateLower = preferredState?.trim().toLowerCase() || '';

  const filtered = q
    ? cities.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.stateName?.toLowerCase().includes(q) ?? false),
      )
    : cities;

  const score = (c: CatalogCity) => {
    const nameMatch = destLower && destLower.includes(c.name.toLowerCase()) ? 1000 : 0;
    const stateMatch = stateLower && c.stateName?.toLowerCase() === stateLower ? 500 : 0;
    const prefixBoost = q && c.name.toLowerCase().startsWith(q) ? 200 : 0;
    return nameMatch + stateMatch + prefixBoost + c.placeCount;
  };

  return [...filtered].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name)).slice(0, limit);
}

/** Summarise provider limitations accurately for the active response. */
export function providerLimitationSummary(response: ListingsResponse | null): string {
  if (!response) {
    return 'Listings come from OpenStreetMap community records. Live room rates, table availability, menus, and reservations are not shown.';
  }
  const hasAnyPrice = response.data.some((item) => item.priceLevel != null || Boolean(item.priceText));
  const hasAnyRating = response.data.some((item) => item.rating != null);
  const gaps: string[] = [];
  if (!hasAnyPrice) gaps.push('prices');
  if (!hasAnyRating) gaps.push('verified ratings');
  gaps.push('cuisines', 'amenities', 'live availability');
  return `${providerLabel(response.provider)} does not supply ${gaps.join(', ')}. Confirm hours and booking directly with the venue.`;
}
