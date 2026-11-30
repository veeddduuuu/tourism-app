import fs from 'fs';
import path from 'path';
import type { Listing, ListingKind, ListingProvider, ListingQuery } from './listings';

export interface OsmNominatimItem {
  place_id: number;
  osm_type: string;
  osm_id: number;
  lat: string;
  lon: string;
  class: string;
  type: string;
  name?: string;
  display_name: string;
  address?: Record<string, string>;
  extratags?: Record<string, string> | null;
  importance?: number;
}

interface CityCoords {
  name: string;
  lat: number;
  lng: number;
  radiusKm?: number;
}

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const DEFAULT_USER_AGENT = 'AarohApp/1.0 (contact@aaroh.app; India Cultural Travel Companion)';
const TIMEOUT_MS = 8000;

/** Pure Haversine distance calculation in kilometres. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

let cachedCities: CityCoords[] | null = null;
function getKnownCities(): CityCoords[] {
  if (cachedCities) return cachedCities;
  try {
    const file = path.resolve(__dirname, '../../content/cities.json');
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(data)) {
        cachedCities = data.map((c) => ({
          name: c.name,
          lat: c.lat,
          lng: c.lng,
          radiusKm: c.radiusKm,
        }));
        return cachedCities;
      }
    }
  } catch {
    // Ignore and fallback to empty
  }
  return [];
}

export function parseOsmPriceLevel(name: string, type: string, extratags?: Record<string, string> | null): { level: number; text: string } {
  const stars = extratags?.stars ? parseInt(extratags.stars, 10) : null;
  if (stars != null && !isNaN(stars)) {
    if (stars >= 5) return { level: 4, text: '₹₹₹₹' };
    if (stars === 4) return { level: 3, text: '₹₹₹' };
    if (stars === 3) return { level: 2, text: '₹₹' };
    return { level: 1, text: '₹' };
  }

  const lower = `${name} ${type}`.toLowerCase();
  if (/palace|resort|oberoi|taj|marriott|hyatt|itc|radisson|leela|luxury|boutique|fine dining/.test(lower)) {
    return { level: 4, text: '₹₹₹₹' };
  }
  if (/grand|suites|club|regency|continental|bistro|brewery/.test(lower)) {
    return { level: 3, text: '₹₹₹' };
  }
  if (/hostel|dharamshala|ashram|homestay|dhaba|bhojanalaya|fast food|cafe|guest house|lodge|inn|budget|canteen|bhavan|mess/.test(lower)) {
    return { level: 1, text: '₹' };
  }
  return { level: 2, text: '₹₹' };
}

export function parseOsmRating(extratags?: Record<string, string> | null): number | null {
  if (!extratags) return null;
  if (extratags.rating) {
    const r = parseFloat(extratags.rating);
    if (!isNaN(r) && r >= 1 && r <= 5) return r;
  }
  return null;
}

export function parseOsmOpenNow(extratags?: Record<string, string> | null): boolean | null {
  if (!extratags?.opening_hours) return null;
  const oh = extratags.opening_hours.toLowerCase().trim();
  if (oh === '24/7' || oh.includes('24/7')) return true;
  return null;
}

export function parseOsmBookingUrl(item: OsmNominatimItem): string {
  const website = item.extratags?.website || item.extratags?.['contact:website'] || item.extratags?.['url'];
  if (website) {
    const trimmed = website.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }
  return `https://www.openstreetmap.org/${item.osm_type}/${item.osm_id}`;
}

export function formatOsmAddress(item: OsmNominatimItem): string {
  if (item.address) {
    const road = item.address.house_number ? `${item.address.house_number} ${item.address.road || ''}`.trim() : item.address.road;
    const parts = [
      road,
      item.address.suburb || item.address.neighbourhood,
      item.address.city || item.address.town || item.address.village || item.address.county,
      item.address.state,
      item.address.postcode,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
  }
  return item.display_name;
}

export function mapOsmItemToListing(item: OsmNominatimItem, query: ListingQuery, centerLat: number | null, centerLng: number | null): Listing | null {
  const rawName = item.name?.trim() || item.address?.tourism || item.address?.amenity;
  if (!rawName) return null;

  const itemLat = parseFloat(item.lat);
  const itemLng = parseFloat(item.lon);

  let distanceKm: number | null = null;
  if (centerLat != null && centerLng != null && Number.isFinite(itemLat) && Number.isFinite(itemLng)) {
    const d = haversineKm(centerLat, centerLng, itemLat, itemLng);
    distanceKm = Math.round(d * 10) / 10;
  }

  // Radius filter if origin is known
  if (query.radiusKm != null && distanceKm != null && distanceKm > query.radiusKm) {
    return null;
  }

  // Names and hotel star classifications cannot establish an actual price.
  const price = { level: null, text: null };
  const rating = parseOsmRating(item.extratags);
  const openNow = parseOsmOpenNow(item.extratags);

  // Filters from query
  if (query.minRating != null && (rating == null || rating < query.minRating)) {
    return null;
  }
  if (query.maxPriceLevel != null && (price.level == null || price.level > query.maxPriceLevel)) {
    return null;
  }
  if (query.openNow === true && openNow !== true) {
    return null;
  }

  // OSM image tags do not establish a media license.
  const imageUrl = null;
  const imageCredit = null;

  return {
    id: `open_street_map:${item.osm_type}:${item.osm_id}`,
    provider: 'open_street_map',
    externalId: `${item.osm_type}:${item.osm_id}`,
    kind: query.kind,
    name: rawName,
    address: formatOsmAddress(item),
    lat: Number.isFinite(itemLat) ? itemLat : null,
    lng: Number.isFinite(itemLng) ? itemLng : null,
    distanceKm,
    rating,
    ratingCount: null,
    priceLevel: price.level,
    priceText: price.text,
    openNow,
    imageUrl,
    imageCredit,
    bookingUrl: parseOsmBookingUrl(item),
  };
}

async function fetchNominatim(url: string): Promise<OsmNominatimItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      headers: {
        'User-Agent': process.env.OSM_USER_AGENT || DEFAULT_USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`Nominatim responded with status ${resp.status}`);
    }
    const data = (await resp.json()) as OsmNominatimItem[];
    return Array.isArray(data) ? data : [];
  } finally {
    clearTimeout(timer);
  }
}

export class OpenStreetMapListingsProvider implements ListingProvider {
  public readonly id = 'open_street_map';
  public readonly attribution = 'Data © OpenStreetMap contributors, ODbL 1.0 (osm.org/copyright)';
  public readonly kinds: ListingKind[] = ['hotel', 'restaurant'];

  async search(query: ListingQuery): Promise<Listing[]> {
    let centerLat: number | null = query.lat ?? null;
    let centerLng: number | null = query.lng ?? null;
    let searchRadiusKm: number = query.radiusKm || 5;

    // Resolve city to coordinates if coords not given
    if (query.city && (centerLat == null || centerLng == null)) {
      const citiesPack = getKnownCities();
      const matched = citiesPack.find((c) => c.name.toLowerCase() === query.city!.toLowerCase());
      if (matched && Number.isFinite(matched.lat) && Number.isFinite(matched.lng)) {
        centerLat = matched.lat;
        centerLng = matched.lng;
        if (!query.radiusKm && matched.radiusKm) {
          searchRadiusKm = matched.radiusKm;
        }
      }
    }

    const keyword = query.kind === 'hotel' ? 'hotel' : 'restaurant';
    let items: OsmNominatimItem[] = [];

    // 1. Try coordinate bounded search if center is known
    if (centerLat != null && centerLng != null) {
      const dLat = searchRadiusKm / 111.0;
      const dLng = searchRadiusKm / (111.0 * Math.cos((centerLat * Math.PI) / 180));
      const minLng = (centerLng - dLng).toFixed(5);
      const maxLat = (centerLat + dLat).toFixed(5);
      const maxLng = (centerLng + dLng).toFixed(5);
      const minLat = (centerLat - dLat).toFixed(5);
      const viewbox = `${minLng},${maxLat},${maxLng},${minLat}`;

      const boundedUrl = `${NOMINATIM_BASE}?format=json&q=${encodeURIComponent(keyword)}&viewbox=${viewbox}&bounded=1&limit=50&addressdetails=1&extratags=1`;
      items = await fetchNominatim(boundedUrl);
    }

    // 2. If bounded search found nothing and city was provided (or no coords given), fallback to city text search
    if (items.length === 0 && query.city) {
      const cityUrl = `${NOMINATIM_BASE}?format=json&q=${encodeURIComponent(`${keyword} in ${query.city}`)}&countrycodes=in&limit=50&addressdetails=1&extratags=1`;
      items = await fetchNominatim(cityUrl);
    }

    // Map items and apply filters
    const seenIds = new Set<string>();
    const listings: Listing[] = [];

    for (const item of items) {
      const mapped = mapOsmItemToListing(item, query, centerLat, centerLng);
      if (mapped && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        listings.push(mapped);
      }
    }

    // Sort: if coords known, nearest first; otherwise keep relevance
    if (centerLat != null && centerLng != null) {
      listings.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    // Pagination
    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(50, query.limit || 20));
    const start = (page - 1) * limit;
    return listings.slice(start, start + limit);
  }
}

export const osmProvider = new OpenStreetMapListingsProvider();
