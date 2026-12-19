import type { CatalogCity, HistoryEntry, Paginated } from "../../services/contracts";
import { getHistory } from "../../services/endpoints/history";
import { getPlaces } from "../../services/endpoints/places";
import { matchesRegion } from "../regions";

export const SEARCH_PAGE_SIZE = 8;
const catalogPageSize = 50;
const recentLimit = 8;

export function validQuery(value: string) {
  return value.trim().length >= 2 && value.trim().length <= 200;
}

export function rememberSearch(recent: string[], value: string) {
  const query = value.trim();
  return [query, ...recent.filter(item => item.toLowerCase() !== query.toLowerCase())].slice(0, recentLimit);
}

export function coordinates(lat: string | number | null, lng: string | number | null) {
  if (lat == null || lng == null || String(lat).trim() === "" || String(lng).trim() === "") return null;
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  return { lat: latitude, lng: longitude };
}

export function nearbyCity(cities: readonly CatalogCity[], lat: number, lng: number, accuracy: number | null) {
  if (accuracy === null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 10_000) return null;
  const rad = Math.PI / 180;
  let closest: CatalogCity | null = null;
  let best = 35;
  for (const city of cities) {
    const point = coordinates(city.lat, city.lng);
    if (!point) continue;
    const a = Math.sin((point.lat - lat) * rad / 2) ** 2 +
      Math.cos(lat * rad) * Math.cos(point.lat * rad) * Math.sin((point.lng - lng) * rad / 2) ** 2;
    const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
    if (km < best) {
      closest = city;
      best = km;
    }
  }
  return closest;
}

export function pageOf<T>(items: T[], page: number): Paginated<T> {
  const start = (page - 1) * SEARCH_PAGE_SIZE;
  return { items: items.slice(start, start + SEARCH_PAGE_SIZE), page, total: items.length, limit: SEARCH_PAGE_SIZE };
}

export async function readHistory(signal: AbortSignal) {
  const first = await getHistory({ limit: catalogPageSize }, signal);
  const all = new Map(first.items.map(entry => [entry.id, entry]));
  // The existing history contract is paginated and exposes no full-text filter.
  for (let page = 2; (page - 1) * first.limit < first.total; page += 1) {
    const next = await getHistory({ page, limit: catalogPageSize }, signal);
    for (const entry of next.items) all.set(entry.id, entry);
  }
  return Array.from(all.values());
}

export function matchStories(entries: HistoryEntry[], query: string) {
  const terms = query.trim().split(/\s+/);
  return entries.filter(entry => {
    const text = [entry.eventTitle, entry.placeName, entry.description].filter(Boolean).join(" ");
    return terms.every(term => matchesRegion(text, term));
  });
}

export async function storyPlaces(entries: HistoryEntry[], state: string, signal: AbortSignal) {
  const ids = [...new Set(entries.flatMap(entry => entry.placeId ? [entry.placeId] : []))];
  const places = new Set<string>();
  for (let start = 0; start < ids.length; start += catalogPageSize) {
    const batch = ids.slice(start, start + catalogPageSize);
    const result = await getPlaces({ ids: batch.join(","), state, limit: catalogPageSize }, signal);
    for (const place of result.items) places.add(place.id);
  }
  return places;
}
