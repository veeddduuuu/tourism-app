import { readExpenses } from './expenses';
import { decodePacks, OFFLINE_STORAGE_KEY } from './offlinePacks';
import { mapsSearch } from './tripCompanion';
import type { JournalStorage } from './journal';

export type EssentialServiceId = 'hospital' | 'pharmacy' | 'atm' | 'police' | 'transit';

export interface EssentialService {
  id: EssentialServiceId;
  label: string;
  queryTerm: string;
  hint: string;
}

export const ESSENTIAL_SERVICES: readonly EssentialService[] = [
  { id: 'hospital', label: 'Hospitals', queryTerm: 'hospital emergency', hint: 'Medical clinics and emergency care' },
  { id: 'pharmacy', label: 'Pharmacies', queryTerm: 'pharmacy medical store', hint: 'Chemists and medicines' },
  { id: 'atm', label: 'ATMs', queryTerm: 'ATM', hint: 'Cash withdrawal points' },
  { id: 'police', label: 'Police stations', queryTerm: 'police station', hint: 'Local police assistance' },
  { id: 'transit', label: 'Stations & transit', queryTerm: 'railway station bus stand', hint: 'Rail, metro and bus hubs' },
] as const;

export interface EmergencyHelpline {
  number: string;
  label: string;
  scope: string;
}

export const INDIA_EMERGENCY_NUMBERS: readonly EmergencyHelpline[] = [
  { number: '112', label: 'National Emergency', scope: 'Police, fire and medical (all India)' },
  { number: '108', label: 'Ambulance', scope: 'Emergency medical transport' },
  { number: '100', label: 'Police', scope: 'Direct police helpline' },
  { number: '1363', label: 'Tourist Helpline', scope: 'Ministry of Tourism 24×7 helpline (1800-11-1363)' },
] as const;

export const PRIORITY_SHORTCUT_CITIES = ['Pune', 'Jaipur', 'Mumbai', 'Delhi', 'Varanasi', 'Kochi'] as const;

export function buildEssentialSearchUrl(service: EssentialService, cityOrArea?: string | null): string {
  const area = (cityOrArea ?? '').trim();
  const query = area ? `${service.queryTerm} in ${area}, India` : `${service.queryTerm} near me`;
  return mapsSearch(query);
}

export interface ForecastDayLike {
  date: string;
  rainChance: number | null;
  level: string;
}

export function forecastRainSummary(days: readonly ForecastDayLike[]) {
  const wetDays = days.filter((day) => day.level === 'caution' || (day.rainChance !== null && day.rainChance >= 50));
  const peakRainChance = days.reduce<number | null>((max, day) => {
    if (day.rainChance === null || !Number.isFinite(day.rainChance)) return max;
    return max === null ? day.rainChance : Math.max(max, day.rainChance);
  }, null);
  return {
    hasRainRisk: wetDays.length > 0,
    wetDayCount: wetDays.length,
    wetDates: wetDays.map((d) => d.date),
    peakRainChance,
  };
}

export interface ShortcutCity {
  id: string;
  name: string;
  stateName: string | null;
}

export function selectDestinationShortcuts<T extends ShortcutCity>(
  cities: readonly T[],
  activeDestination?: string | null,
  limit = 6,
): T[] {
  const picked: T[] = [];
  const seen = new Set<string>();
  const addMatch = (name: string) => {
    const target = name.trim().toLowerCase();
    if (!target) return;
    const match = cities.find(
      (c) => !seen.has(c.id) && (c.name.toLowerCase() === target || target.includes(c.name.toLowerCase())),
    );
    if (match && picked.length < limit) {
      seen.add(match.id);
      picked.push(match);
    }
  };
  if (activeDestination) addMatch(activeDestination);
  for (const name of PRIORITY_SHORTCUT_CITIES) addMatch(name);
  for (const city of cities) {
    if (picked.length >= limit) break;
    if (!seen.has(city.id)) {
      seen.add(city.id);
      picked.push(city);
    }
  }
  return picked;
}

export interface BrowserToolsSummary {
  ledgerCount: number;
  totalSpentPaise: number;
  latestLedgerName: string | null;
  offlineCount: number;
  storageWarning: boolean;
}

export function readBrowserToolsSummary(storage: JournalStorage | null | undefined): BrowserToolsSummary {
  if (!storage) {
    return { ledgerCount: 0, totalSpentPaise: 0, latestLedgerName: null, offlineCount: 0, storageWarning: false };
  }
  let ledgerCount = 0;
  let totalSpentPaise = 0;
  let latestLedgerName: string | null = null;
  let offlineCount = 0;
  let storageWarning = false;

  try {
    const book = readExpenses(storage);
    ledgerCount = book.ledgers.length;
    latestLedgerName = book.ledgers[0]?.name ?? null;
    for (const ledger of book.ledgers) {
      for (const expense of ledger.expenses) totalSpentPaise += expense.paise;
    }
  } catch {
    storageWarning = true;
  }

  try {
    const packs = decodePacks(storage.getItem(OFFLINE_STORAGE_KEY));
    offlineCount = packs.length;
  } catch {
    storageWarning = true;
  }

  return { ledgerCount, totalSpentPaise, latestLedgerName, offlineCount, storageWarning };
}
