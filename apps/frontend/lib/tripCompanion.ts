import { distanceKm, validCoordinates } from '@aaroh/shared';
import type { Coordinates } from '@aaroh/shared';
import type { ItineraryDay } from '../services/contracts';

export interface TripStop {
  key: string;
  name: string;
  placeId?: string;
  point?: Coordinates;
}

export interface LocationFix extends Coordinates {
  accuracy: number | null;
  timestamp: number;
}

export function tripStops(day: ItineraryDay): TripStop[] {
  const seen = new Set<string>();
  const suggestions = (day.places ?? []).map((name) => ({ name, from_catalog: false, place_id: undefined, lat: null, lng: null }));
  return [...(day.stops ?? []), ...suggestions].flatMap((stop) => {
    const normalized = stop.name.trim().toLowerCase();
    if (!normalized || seen.has(normalized)) return [];
    seen.add(normalized);
    const placeId = stop.from_catalog ? stop.place_id ?? undefined : undefined;
    const point = placeId && validCoordinates(stop) ? { lat: stop.lat, lng: stop.lng } : undefined;
    return [{ key: `${day.date}:${placeId ?? normalized}`, name: stop.name, placeId, point }];
  });
}

export function currentFix(fix: LocationFix | null, now = Date.now()): fix is LocationFix {
  return fix !== null && now - fix.timestamp < 90_000 && now - fix.timestamp >= -5_000;
}

export function arrivalCandidate(stops: TripStop[], fix: LocationFix | null, now = Date.now()): TripStop | undefined {
  if (!currentFix(fix, now) || fix.accuracy === null || fix.accuracy < 0 || fix.accuracy > 75) return;
  const accuracy = fix.accuracy;
  return stops.flatMap((stop) => stop.point ? [{ stop, meters: distanceKm(fix, stop.point) * 1000 }] : [])
    .filter(({ meters }) => meters + accuracy <= 150)
    .sort((a, b) => a.meters - b.meters)[0]?.stop;
}

export function indiaDate(now = Date.now()) {
  return new Date(now + 330 * 60_000).toISOString().slice(0, 10);
}

export function mapsDirections(destination: Coordinates | string) {
  const query = typeof destination === 'string' ? destination : `${destination.lat},${destination.lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}&dir_action=navigate`;
}

export function mapsSearch(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Follow the same visit keys as the map. Skip past days and completed stops. */
export function nextTripStop(days: ItineraryDay[], visits: Record<string, string>, today: string) {
  for (const day of days) {
    if (day.date < today) continue;
    const stop = tripStops(day).find(item => !Object.hasOwn(visits, item.key));
    if (stop) return { date: day.date, name: stop.name };
  }
}
