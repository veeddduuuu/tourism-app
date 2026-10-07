import { createHash } from 'crypto';
import { and, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { cities, historyEntries, places, states, traditionalFoods } from '../db/schema';
import { haversineKm } from '../ingest/geo';
import {
  destinationTokens,
  truncateBrief,
  type CatalogPlace,
} from './catalogMatch';

/**
 * SQL retrieval for catalog grounding (trip planner, stories, weather reroute).
 * Plain retrieve-then-prompt — no embeddings.
 */

export interface CatalogCity {
  id: string;
  name: string;
  stateId: string | null;
  stateName: string | null;
  lat: number | null;
  lng: number | null;
}

export interface CatalogScope {
  cities: CatalogCity[];
  /** How the scope was resolved, for logs. */
  matchedBy: 'city' | 'state' | 'fuzzy' | 'none';
}

const num = (v: string | number | null | undefined): number | null => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const citySelect = {
  id: cities.id,
  name: cities.name,
  stateId: cities.stateId,
  stateName: states.name,
  lat: cities.lat,
  lng: cities.lng,
};

type CityRow = {
  id: string;
  name: string;
  stateId: string | null;
  stateName: string | null;
  lat: string | null;
  lng: string | null;
};

function toCatalogCity(row: CityRow): CatalogCity {
  return { ...row, lat: num(row.lat), lng: num(row.lng) };
}

/**
 * Destination string → catalog cities. "Jaipur" and "Jaipur, Udaipur" match
 * cities by name; "Rajasthan" expands to the state's allowlisted cities.
 */
export async function resolveCatalogScope(destination: string): Promise<CatalogScope> {
  const tokens = destinationTokens(destination).map((t) => t.toLowerCase());
  if (!tokens.length) return { cities: [], matchedBy: 'none' };

  const byCity = await db
    .select(citySelect)
    .from(cities)
    .leftJoin(states, eq(cities.stateId, states.id))
    .where(inArray(sql`lower(${cities.name})`, tokens));
  if (byCity.length) {
    return { cities: byCity.map(toCatalogCity), matchedBy: 'city' };
  }

  const stateRows = await db
    .select({ id: states.id })
    .from(states)
    .where(inArray(sql`lower(${states.name})`, tokens));
  if (stateRows.length) {
    const inState = await db
      .select(citySelect)
      .from(cities)
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(inArray(cities.stateId, stateRows.map((s) => s.id)))
      .orderBy(cities.name);
    return { cities: inState.map(toCatalogCity), matchedBy: 'state' };
  }

  // "Jaipur city trip" / "Old Goa" — catalog city name contained in the text.
  const haystack = destination.toLowerCase();
  const fuzzy = await db
    .select(citySelect)
    .from(cities)
    .leftJoin(states, eq(cities.stateId, states.id))
    .where(
      and(
        sql`length(${cities.name}) >= 3`,
        sql`position(lower(${cities.name}) in ${haystack}) > 0`
      )
    )
    .limit(5);
  return {
    cities: fuzzy.map(toCatalogCity),
    matchedBy: fuzzy.length ? 'fuzzy' : 'none',
  };
}

/**
 * Top places for the scoped cities, spread round-robin across cities so a
 * multi-city trip does not get 24 rows from the first city. Rows with a brief
 * and coordinates rank first, then rating.
 */
export async function retrieveCatalogPlaces(
  scope: CatalogScope,
  opts: { limit?: number; briefChars?: number } = {}
): Promise<CatalogPlace[]> {
  const limit = opts.limit ?? 24;
  const briefChars = opts.briefChars ?? 160;
  const cityIds = scope.cities.map((c) => c.id);
  if (!cityIds.length || limit <= 0) return [];

  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      cityId: places.cityId,
      city: cities.name,
      lat: places.lat,
      lng: places.lng,
      rating: places.rating,
      historyBrief: places.historyBrief,
    })
    .from(places)
    .leftJoin(cities, eq(places.cityId, cities.id))
    .where(inArray(places.cityId, cityIds))
    .orderBy(
      sql`(${places.historyBrief} is null)`,
      sql`(${places.lat} is null)`,
      sql`${places.rating} desc nulls last`,
      places.name
    )
    .limit(Math.max(limit * 4, 60));

  const buckets = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.cityId ?? '';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(row);
  }
  const picked: typeof rows = [];
  const queues = [...buckets.values()];
  while (picked.length < limit && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) picked.push(next);
      if (picked.length >= limit) break;
    }
  }

  return picked.map((row, i) => ({
    ref: `P${i + 1}`,
    id: row.id,
    name: row.name,
    category: row.category,
    city: row.city,
    cityId: row.cityId,
    brief: truncateBrief(row.historyBrief, briefChars),
    lat: num(row.lat),
    lng: num(row.lng),
    rating: num(row.rating),
  }));
}

export interface NearbyPlace extends CatalogPlace {
  distanceKm: number | null;
}

/**
 * Places with the given categories within `radiusKm` of a point (bounding box
 * in SQL, haversine in JS). Rows in `cityId` without coordinates are kept with
 * a null distance so a coordinate-poor demo catalog still yields options.
 */
export async function retrievePlacesNear(opts: {
  lat: number | null;
  lng: number | null;
  cityId: string | null;
  radiusKm: number;
  categories: string[];
  excludeIds?: string[];
  limit?: number;
}): Promise<NearbyPlace[]> {
  const { lat, lng, cityId, radiusKm, categories } = opts;
  const exclude = new Set(opts.excludeIds ?? []);
  const limit = opts.limit ?? 40;
  if (!categories.length) return [];

  const areaConds = [];
  if (lat != null && lng != null) {
    const dLat = radiusKm / 111;
    const dLng = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
    areaConds.push(
      and(
        isNotNull(places.lat),
        isNotNull(places.lng),
        sql`${places.lat}::float8 between ${lat - dLat} and ${lat + dLat}`,
        sql`${places.lng}::float8 between ${lng - dLng} and ${lng + dLng}`
      )
    );
  }
  if (cityId) areaConds.push(eq(places.cityId, cityId));
  if (!areaConds.length) return [];

  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      cityId: places.cityId,
      city: cities.name,
      lat: places.lat,
      lng: places.lng,
      rating: places.rating,
      historyBrief: places.historyBrief,
    })
    .from(places)
    .leftJoin(cities, eq(places.cityId, cities.id))
    .where(
      and(
        inArray(places.category, categories),
        or(...areaConds)
      )
    )
    .limit(limit * 3);

  const out: NearbyPlace[] = [];
  for (const row of rows) {
    if (exclude.has(row.id)) continue;
    const pLat = num(row.lat);
    const pLng = num(row.lng);
    const distanceKm =
      lat != null && lng != null && pLat != null && pLng != null
        ? Math.round(haversineKm(lat, lng, pLat, pLng) * 10) / 10
        : null;
    if (distanceKm != null && distanceKm > radiusKm) continue;
    out.push({
      ref: '',
      id: row.id,
      name: row.name,
      category: row.category,
      city: row.city,
      cityId: row.cityId,
      brief: truncateBrief(row.historyBrief, 140),
      lat: pLat,
      lng: pLng,
      rating: num(row.rating),
      distanceKm,
    });
  }
  return out.slice(0, limit);
}

export async function retrieveStateFoods(stateId: string, limit = 3) {
  return db
    .select({
      id: traditionalFoods.id,
      name: traditionalFoods.name,
      description: traditionalFoods.description,
    })
    .from(traditionalFoods)
    .where(eq(traditionalFoods.stateId, stateId))
    .limit(limit);
}

export interface StoryFactPlace {
  ref: string;
  id: string;
  name: string;
  city: string | null;
  brief: string;
}

export interface StoryFactHistory {
  ref: string;
  id: string;
  title: string;
  year: number | null;
  era: string | null;
  description: string;
  placeName: string | null;
}

export interface StoryContext {
  places: StoryFactPlace[];
  history: StoryFactHistory[];
  /** Changes when the retrieved rows change — part of the story cache key. */
  version: string;
}

/**
 * Place briefs + history entries for a state / city / place story. Returns
 * empty lists (not an error) when the catalog has nothing usable.
 */
export async function retrieveStoryContext(target: {
  state?: string;
  city?: string;
  place?: string;
}): Promise<StoryContext> {
  let cityIds: string[] = [];
  let focusPlaceId: string | null = null;

  if (target.place) {
    const hit = await db
      .select({ id: places.id, cityId: places.cityId })
      .from(places)
      .where(sql`lower(${places.name}) = lower(${target.place})`)
      .limit(1);
    if (hit[0]) {
      focusPlaceId = hit[0].id;
      if (hit[0].cityId) cityIds = [hit[0].cityId];
    }
  }
  if (!cityIds.length && (target.city || target.state)) {
    const scope = await resolveCatalogScope(target.city || target.state || '');
    cityIds = scope.cities.map((c) => c.id);
  }
  if (!cityIds.length) return { places: [], history: [], version: 'empty' };

  const placeRows = await db
    .select({
      id: places.id,
      name: places.name,
      city: cities.name,
      historyBrief: places.historyBrief,
      updatedAt: places.updatedAt,
    })
    .from(places)
    .leftJoin(cities, eq(places.cityId, cities.id))
    .where(
      and(
        inArray(places.cityId, cityIds),
        sql`length(coalesce(${places.historyBrief}, '')) >= 40`
      )
    )
    .orderBy(
      ...(focusPlaceId ? [sql`(${places.id} = ${focusPlaceId}) desc`] : []),
      sql`${places.rating} desc nulls last`,
      places.name
    )
    .limit(6);

  const historyRows = await db
    .select({
      id: historyEntries.id,
      title: historyEntries.eventTitle,
      year: historyEntries.year,
      era: historyEntries.era,
      description: historyEntries.description,
      placeName: places.name,
      updatedAt: historyEntries.updatedAt,
    })
    .from(historyEntries)
    .innerJoin(places, eq(historyEntries.placeId, places.id))
    .where(inArray(places.cityId, cityIds))
    .orderBy(sql`${historyEntries.year} asc nulls last`)
    .limit(6);

  const hash = createHash('sha1');
  for (const r of [...placeRows, ...historyRows]) {
    hash.update(`${r.id}:${r.updatedAt?.toISOString() ?? ''};`);
  }

  return {
    places: placeRows.map((r, i) => ({
      ref: `P${i + 1}`,
      id: r.id,
      name: r.name,
      city: r.city,
      brief: truncateBrief(r.historyBrief, 320),
    })),
    history: historyRows.map((r, i) => ({
      ref: `H${i + 1}`,
      id: r.id,
      title: r.title,
      year: r.year,
      era: r.era,
      description: truncateBrief(r.description, 240),
      placeName: r.placeName,
    })),
    version: hash.digest('hex').slice(0, 10),
  };
}
