import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPENSE_KEY, writeLedger } from './expenses';
import { OFFLINE_STORAGE_KEY } from './offlinePacks';
import {
  buildEssentialSearchUrl,
  ESSENTIAL_SERVICES,
  forecastRainSummary,
  INDIA_EMERGENCY_NUMBERS,
  readBrowserToolsSummary,
  selectDestinationShortcuts,
} from './travelTools';

const memoryStorage = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
};

test('essential service search URLs scope to city when provided and fall back safely', () => {
  const hospital = ESSENTIAL_SERVICES.find((s) => s.id === 'hospital')!;
  assert.ok(buildEssentialSearchUrl(hospital, 'Pune').includes(encodeURIComponent('hospital emergency in Pune, India')));
  assert.ok(buildEssentialSearchUrl(hospital, '  ').includes(encodeURIComponent('hospital emergency near me')));
  assert.ok(INDIA_EMERGENCY_NUMBERS.some((h) => h.number === '112'));
});

test('forecast rain summary flags caution and high-rain days while handling nulls', () => {
  const clear = forecastRainSummary([
    { date: '2026-12-20', rainChance: 10, level: 'clear' },
    { date: '2026-12-21', rainChance: null, level: 'clear' },
  ]);
  assert.equal(clear.hasRainRisk, false);
  assert.equal(clear.wetDayCount, 0);
  assert.equal(clear.peakRainChance, 10);

  const wet = forecastRainSummary([
    { date: '2026-12-20', rainChance: 20, level: 'clear' },
    { date: '2026-12-21', rainChance: 65, level: 'caution' },
    { date: '2026-12-22', rainChance: 55, level: 'watch' },
  ]);
  assert.equal(wet.hasRainRisk, true);
  assert.equal(wet.wetDayCount, 2);
  assert.deepEqual(wet.wetDates, ['2026-12-21', '2026-12-22']);
  assert.equal(wet.peakRainChance, 65);
});

test('destination shortcuts prioritise active destination without duplicating cities', () => {
  const cities = [
    { id: 'c1', name: 'Agra', stateName: 'Uttar Pradesh' },
    { id: 'c2', name: 'Jaipur', stateName: 'Rajasthan' },
    { id: 'c3', name: 'Pune', stateName: 'Maharashtra' },
    { id: 'c4', name: 'Udaipur', stateName: 'Rajasthan' },
  ];
  const picked = selectDestinationShortcuts(cities, 'Udaipur, Rajasthan', 3);
  assert.deepEqual(picked.map((c) => c.name), ['Udaipur', 'Pune', 'Jaipur']);
});

test('browser tools summary reconciles ledgers and offline packs and isolates corrupt storage', () => {
  const storage = memoryStorage();
  writeLedger(storage, 0, {
    id: 'trip-1',
    name: 'Pune weekend',
    budgetPaise: 500000,
    travellers: 2,
    expenses: [{ id: 'e1', date: '2026-12-19', category: 'Food', description: 'Misal', paise: 25000 }],
  });
  storage.setItem(
    OFFLINE_STORAGE_KEY,
    JSON.stringify([
      {
        version: 1,
        downloadedAt: '2026-12-19T00:00:00Z',
        truncated: false,
        note: 'Test',
        region: { id: 'r1', name: 'Maharashtra', description: null, capital: null, language: null, bestSeason: null, source: null },
        places: [],
        foods: [],
        festivals: [],
        history: [],
      },
    ]),
  );
  const summary = readBrowserToolsSummary(storage);
  assert.deepEqual(summary, {
    ledgerCount: 1,
    totalSpentPaise: 25000,
    latestLedgerName: 'Pune weekend',
    offlineCount: 1,
    storageWarning: false,
  });

  storage.setItem(EXPENSE_KEY, '{corrupt');
  const degraded = readBrowserToolsSummary(storage);
  assert.equal(degraded.storageWarning, true);
  assert.equal(degraded.offlineCount, 1);
  assert.equal(degraded.ledgerCount, 0);
});
