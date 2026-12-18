import { distanceKm, validCoordinates } from "@aaroh/shared";
import type { CatalogCity } from "../services/contracts";

export function nearestCity(cities: CatalogCity[], point: {lat:number; lng:number}) {
  let best: CatalogCity | undefined;
  let radius = 35;
  for (const city of cities) {
    if (!city.lat || !city.lng) continue;
    const center = { lat: Number(city.lat), lng: Number(city.lng) };
    if (!validCoordinates(center)) continue;
    const distance = distanceKm(point, center);
    if (distance < radius) {
      radius = distance;
      best = city;
    }
  }
  return best;
}

export function dailyOrder<T>(items: T[], date: Date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const start = items.length ? day % items.length : 0;
  return items.slice(start).concat(items.slice(0, start));
}
