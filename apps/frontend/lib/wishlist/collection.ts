import { distanceKm, validCoordinates } from '@aaroh/shared';
import { currentFix, indiaDate, type LocationFix } from '../tripCompanion';
import type { Place, SavedTrip } from '../../services/contracts';

export interface Entry {
  id: string;
  note: string;
  theme: string;
  trip: string;
  date: string;
  visited: boolean;
  dismissed: boolean;
  updatedAt: string;
  source: 'device' | 'import';
}
export type Library = {
  entries: Entry[];
  revision: number;
  pending: boolean;
};
export const empty: Library = { entries: [], revision: 0, pending: false };

export function deviceEntries(ids: string[], entries: Entry[] = [], now = new Date().toISOString()): Entry[] {
  const byId = new Map(entries.map(e => [e.id, e]));
  return [...new Set(ids)].map(id => byId.get(id) ?? {
    id, note: '', theme: '', trip: '', date: '', visited: false,
    dismissed: false, updatedAt: now, source: 'device',
  });
}

export function importEntries(account: Entry[], device: Entry[]): Entry[] {
  // Existing account edits always win. The original remains on the device.
  const rows = new Map(account.map(e => [e.id, e]));
  for (const entry of device) {
    if (!rows.has(entry.id)) rows.set(entry.id, { ...entry, source: 'import' });
  }
  if (rows.size > 40) throw new Error('Remove some places first. An account holds up to 40 places.');
  return [...rows.values()];
}

export function validDate(value: string) {
  const time = Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 10) === value;
}

export type Item = { entry: Entry; place?: Pick<Place, 'id' | 'name' | 'stateName'> & Partial<Place>; missing: boolean };
export type Group = 'City' | 'Trip' | 'Theme';
export function collections(items: Item[], group: Group, query: string, alphabetical: boolean) {
  const groups = new Map<string, Item[]>();
  const title = (i: Item) => i.place?.name ?? i.entry.id;
  const sorted = [...items].reverse();
  if (alphabetical) sorted.sort((a, b) => title(a).localeCompare(title(b)));
  for (const item of sorted) {
    const { entry, place } = item;
    const city = [place?.cityName, place?.stateName].filter(Boolean).join(', ');
    const terms = [title(item), city, place?.category, entry.note, entry.trip, entry.theme, entry.date];
    if (!terms.join(' ').toLowerCase().includes(query.trim().toLowerCase())) continue;
    const name = group === 'City' ? city || 'Location unknown'
      : group === 'Trip' ? entry.trip || 'No trip yet' : entry.theme || place?.category || 'Unthemed';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(item);
  }
  return [...groups];
}

type Trip = Pick<NonNullable<SavedTrip['generatedItinerary']>, 'destination' | 'start_date' | 'end_date'>;
export function rediscover(items: Item[], trips: Trip[], fix: LocationFix | null, now = Date.now()) {
  const today = indiaDate(now);
  const weekday = new Date(today).getUTCDay();
  const eligible = items.filter(i => !i.missing && !i.entry.visited && !i.entry.dismissed);
  const reasons = new Map<string, string[]>();
  for (const { entry, place: p } of eligible) {
    const why: string[] = [];
    if (p && currentFix(fix, now) && validCoordinates(fix) && validCoordinates(p)) {
      const km = distanceKm(fix, p);
      if (km <= 10) why.push(`About ${km.toFixed(1)} km away in a straight line`);
    }
    if (validDate(entry.date) && entry.date >= today && entry.date <= indiaDate(now + 7 * 86400000)) {
      why.push(`Your visit date is ${entry.date}`);
    }
    const city = p?.cityName?.trim().toLowerCase();
    const full = [city, p?.stateName?.trim().toLowerCase()].filter(Boolean).join(', ');
    const trip = city && trips.find(t => [city, full].includes(t.destination?.trim().toLowerCase())
      && validDate(t.start_date) && validDate(t.end_date) && t.start_date >= today && t.end_date >= t.start_date);
    if (trip) why.push(`Your ${trip.destination} trip starts ${trip.start_date}`);
    if (p && city && [5, 6, 0].includes(weekday)) {
      const count = eligible.filter(i => p.cityId ? i.place?.cityId === p.cityId
        : i.place?.cityName === p.cityName && i.place?.stateName === p.stateName).length;
      if (count > 1) why.push(`Weekend idea · ${count} saves in ${p.cityName}`);
    }
    if (why.length) reasons.set(entry.id, why);
  }
  return reasons;
}
