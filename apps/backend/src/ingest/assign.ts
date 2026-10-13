import { haversineKm } from './geo';

export interface CityCircle {
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
}

/**
 * The allowlisted city a point belongs to: the nearest city centre among the
 * cities whose discovery radius covers the point. Where two radii overlap
 * (Pushkar/Ajmer, Rishikesh/Haridwar) this keeps a place from being filed
 * under whichever city happened to be ingested first. Null = outside every
 * radius.
 */
export function owningCity(
  point: { lat: number; lng: number },
  circles: CityCircle[]
): (CityCircle & { distanceKm: number }) | null {
  let best: (CityCircle & { distanceKm: number }) | null = null;
  for (const c of circles) {
    const d = haversineKm(point.lat, point.lng, c.lat, c.lng);
    if (d > c.radiusKm + 1) continue;
    if (!best || d < best.distanceKm) best = { ...c, distanceKm: d };
  }
  return best;
}
