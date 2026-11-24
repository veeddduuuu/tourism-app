import {
  matchCatalogPlace,
  normalizeName,
  type CatalogPlace,
} from '../services/catalogMatch';
import type {
  GroundingStats,
  ItineraryDay,
  ItineraryPlan,
  ItineraryStop,
} from './types';
import { envNumber } from '../utils/envNumber';

/**
 * Spec 01 asks for "a majority" of activity stops to resolve to catalog
 * places. 0.6 makes that a fixed pass/fail line with a little headroom over
 * a bare majority. Tune with TRIP_PLANNER_MATCH_TARGET (0–1).
 */
export const CATALOG_MATCH_TARGET = envNumber('TRIP_PLANNER_MATCH_TARGET', 0.6, { min: 0, max: 1 });

/**
 * Resolve named places in itinerary order. Prefer the explicit catalog refs
 * when they match a name, then append any remaining valid refs.
 */
export function groundDay(day: ItineraryDay, catalog: CatalogPlace[]): ItineraryDay {
  const byRef = new Map(catalog.map((p) => [p.ref.toUpperCase(), p]));
  const stops: ItineraryStop[] = [];
  const seen = new Set<string>();

  const add = (place: CatalogPlace | null, rawName: string) => {
    const name = place?.name ?? rawName.trim();
    const key = place ? `id:${place.id}` : `name:${normalizeName(name)}`;
    if (!name || seen.has(key)) return;
    seen.add(key);
    stops.push(
      place
        ? {
            name: place.name,
            place_id: place.id,
            from_catalog: true,
            category: place.category,
            lat: place.lat,
            lng: place.lng,
          }
        : {
            name,
            place_id: null,
            from_catalog: false,
            category: null,
            lat: null,
            lng: null,
          }
    );
  };

  const referenced = (day.place_refs ?? []).flatMap(ref => {
    const place = byRef.get(ref.trim().toUpperCase());
    return place ? [place] : [];
  });
  const dayCity = normalizeName(day.city);
  const local = dayCity ? catalog.filter(place => normalizeName(place.city ?? '') === dayCity) : [];
  for (const name of day.places) {
    add(
      matchCatalogPlace(name, referenced) ??
        matchCatalogPlace(name, local) ??
        matchCatalogPlace(name, catalog),
      name
    );
  }
  for (const place of referenced) {
    add(place, place.name);
  }

  const { place_refs: _refs, ...rest } = day;
  return { ...rest, places: stops.map((s) => s.name), stops };
}

export function groundItinerary(
  plan: ItineraryPlan,
  catalog: CatalogPlace[]
): ItineraryPlan {
  return { ...plan, days: plan.days.map((d) => groundDay(d, catalog)) };
}

export function groundingStats(
  plan: ItineraryPlan | null,
  catalog: CatalogPlace[],
  scope: string[],
  enabled: boolean
): GroundingStats {
  const stops = plan?.days.flatMap((d) => d.stops) ?? [];
  const catalogStops = stops.filter((s) => s.from_catalog).length;
  const ratio = stops.length ? Math.round((catalogStops / stops.length) * 100) / 100 : 0;
  return {
    enabled,
    scope,
    catalog_places: catalog.length,
    named_stops: stops.length,
    catalog_stops: catalogStops,
    catalog_ratio: ratio,
    target_ratio: CATALOG_MATCH_TARGET,
    meets_target: enabled && catalog.length > 0 && stops.length > 0 && ratio >= CATALOG_MATCH_TARGET,
  };
}
