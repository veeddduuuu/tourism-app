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

/**
 * Resolve a day's named places against the catalog. Refs the model returned
 * (P3…) win; remaining names are matched by normalized name. Matched stops
 * take the catalog's canonical name so the UI can deep-link by name or id.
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

  for (const ref of day.place_refs ?? []) {
    const place = byRef.get(ref.trim().toUpperCase());
    if (place) add(place, place.name);
  }
  for (const name of day.places) {
    add(matchCatalogPlace(name, catalog), name);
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
  return {
    enabled,
    scope,
    catalog_places: catalog.length,
    named_stops: stops.length,
    catalog_stops: catalogStops,
    catalog_ratio: stops.length
      ? Math.round((catalogStops / stops.length) * 100) / 100
      : 0,
  };
}
