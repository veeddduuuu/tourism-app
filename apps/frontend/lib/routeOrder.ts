import type { JournalStorage } from './journal';
export const ROUTE_KEY = 'aaroh.route-order.v1';
export interface RouteStop { id: string; name: string; lat: number; lng: number; timings: string | null; locked: boolean }
export const validRouteStop = (s: RouteStop): boolean => !!s && typeof s.id === 'string' && s.id.length > 0 && s.id.length <= 100 && typeof s.name === 'string' && s.name.trim().length > 0 && s.name.length <= 200 && Number.isFinite(s.lat) && Math.abs(s.lat) <= 90 && Number.isFinite(s.lng) && Math.abs(s.lng) <= 180 && typeof s.locked === 'boolean' && (s.timings === null || (typeof s.timings === 'string' && s.timings.length <= 2000));
export function validateRoute(stops: RouteStop[]) {
  if (!Array.isArray(stops) || stops.length > 8 || !stops.every(validRouteStop) || new Set(stops.map(s => s.id)).size !== stops.length) throw new Error('Select up to eight unique catalog places with valid coordinates.');
}
export function distanceKm(a: RouteStop, b: RouteStop): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
export const routeKm = (stops: RouteStop[]): number => stops.slice(1).reduce((sum, s, i) => sum + distanceKm(stops[i], s), 0);
export function optimizeRoute(stops: RouteStop[]): RouteStop[] {
  validateRoute(stops);
  if (stops.length < 3) return [...stops];
  let best = [...stops], bestLength = routeKm(stops);
  const movable = stops.filter((s, i) => i > 0 && !s.locked);
  const walk = (prefix: RouteStop[], remaining: RouteStop[], length: number) => {
    const i = prefix.length;
    if (i === stops.length) { if (length < bestLength - 0.000001) { best = prefix; bestLength = length; } return; }
    const fixed = i === 0 || stops[i].locked;
    const choices = fixed ? [stops[i]] : remaining;
    for (const next of choices) {
      const nextLength = length + (prefix.length ? distanceKm(prefix[prefix.length - 1], next) : 0);
      if (nextLength > bestLength + 0.000001) continue;
      walk([...prefix, next], fixed ? remaining : remaining.filter(s => s.id !== next.id), nextLength);
    }
  };
  walk([], movable, 0);
  return best;
}
export function moveRouteStop(stops: RouteStop[], index: number, delta: -1 | 1): RouteStop[] {
  const target = index + delta;
  if (index <= 0 || target <= 0 || target >= stops.length || stops[index].locked || stops[target].locked) throw new Error('The first stop and locked positions stay fixed. Unlock a position before moving it.');
  const next = [...stops]; [next[index], next[target]] = [next[target], next[index]]; return next;
}
export function readRoute(storage: JournalStorage): RouteStop[] {
  const raw = storage.getItem(ROUTE_KEY); if (raw === null) return [];
  try { const stops = JSON.parse(raw); validateRoute(stops); return stops; }
  catch { throw new Error('Saved route cannot be read. Existing data is preserved; do not overwrite it.'); }
}
export function saveRoute(storage: JournalStorage, stops: RouteStop[], expectedRaw: string | null): string {
  validateRoute(stops); readRoute(storage);
  if (storage.getItem(ROUTE_KEY) !== expectedRaw) throw new Error('The saved route changed in another tab. Reload it before saving.');
  const raw = JSON.stringify(stops);
  try { storage.setItem(ROUTE_KEY, raw); } catch { throw new Error('Route could not be saved. Storage is full or unavailable; your current order is still visible.'); }
  return raw;
}
