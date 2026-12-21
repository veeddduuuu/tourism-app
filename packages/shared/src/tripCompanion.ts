export const NEARBY_CATEGORIES = ['hospital', 'bank', 'atm', 'fuel', 'pharmacy', 'police', 'transit'] as const;
export type NearbyCategory = typeof NEARBY_CATEGORIES[number];
export const NEARBY_RADIUS_KM = 5;

export interface Coordinates { lat: number; lng: number }
export interface NearbyService extends Coordinates {
  id: string;
  name: string;
  distanceKm: number;
  address: string | null;
}
export interface NearbyServices {
  items: NearbyService[];
  radiusKm: number;
  source: 'openstreetmap';
}

export function validCoordinates(value: { lat?: unknown; lng?: unknown }): value is Coordinates {
  return typeof value.lat === 'number' && Math.abs(value.lat) <= 90 &&
    typeof value.lng === 'number' && Math.abs(value.lng) <= 180;
}

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const h = Math.sin(radians(b.lat - a.lat) / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
