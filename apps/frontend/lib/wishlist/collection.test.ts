import assert from 'node:assert/strict';
import test from 'node:test';
import { collections, deviceEntries, importEntries, rediscover, validDate, type Item } from './collection';
import { libraryKey, parseLibrary, sync } from './sync';

const a = 'dc74ef89-3076-44ec-9c3d-961ffc6373ff';
const b = '7fbb4af3-2850-41cc-92b4-92ed6240f971';
const device = deviceEntries([a, b, a]);
const friday = Date.parse('2026-12-17T18:30:00Z');
const rows: Item[] = device.map(entry => ({
  entry: { ...entry, date: '2026-12-25', trip: 'Winter', theme: 'Architecture', note: 'Morning' },
  place: { id: entry.id, name: entry.id, cityName: 'Pune', stateName: 'Maharashtra', lat: 18.5, lng: 73.8 },
  missing: false,
}));

test('legacy IDs stay ordered and unique, including unavailable catalog records', () => {
  assert.deepEqual(device.map(e => e.id), [a, b]);
  const missing = { entry: rows[0].entry, missing: true };
  assert.equal(collections([missing], 'Trip', 'morning', false)[0][1][0], missing);
  assert.equal(rediscover([missing], [], null, friday).size, 0);
  assert.equal(collections(rows, 'City', 'pune', true)[0][1][0].entry.id, b);
  assert.equal(collections(rows, 'Theme', 'winter', false)[0][0], 'Architecture');
  assert.deepEqual(collections(rows, 'Theme', 'Mumbai', false), []);
});

test('private device edits survive reload and moves without replacing the ID list', () => {
  const data = { entries: rows.map(i => i.entry), revision: 0, pending: false };
  const loaded = parseLibrary(JSON.parse(JSON.stringify(data)), null);
  assert.deepEqual(deviceEntries([a], loaded.entries), [rows[0].entry]);
  assert.throws(() => parseLibrary(data, 'user1'));
  assert.throws(() => parseLibrary({ ...data, entries: [...data.entries, data.entries[0]] }, null));
});

test('Indian midnight, fresh proximity, weekend grouping, date and matching future trip', () => {
  const fix = { lat: 18.51, lng: 73.8, timestamp: friday, accuracy: 10 };
  const trip = { destination: 'Pune, Maharashtra', start_date: '2026-12-20', end_date: '2026-12-21' };
  assert.equal(rediscover(rows, [trip], fix, friday).get(a)?.length, 4);
  assert.equal(rediscover(rows, [], null, friday - 1).size, 0);
  assert.equal(rediscover(rows.slice(0, 1), [{ ...trip, destination: 'Pune, Bihar' }], fix, friday + 100000).get(a)?.length, 1);
  assert.equal(validDate('2026-02-29'), false);
});

test('dismissal and self-reported visits suppress suggestions without deleting saves', () => {
  const hidden = rows.map((i, n) => ({ ...i, entry: { ...i.entry, dismissed: n === 0, visited: n === 1 } }));
  assert.equal(rediscover(hidden, [], null, friday).size, 0);
  assert.equal(collections(hidden, 'City', '', false)[0][1].length, 2);
});

test('import retries preserve account edits and isolate owners', () => {
  const account = importEntries([], device);
  account[0].note = 'Private';
  assert.deepEqual(importEntries(account, device), account);
  assert.equal(device[0].note, '');
  assert.notEqual(libraryKey('user1'), libraryKey('user2'));
  assert.notEqual(libraryKey('device'), libraryKey(null));
  assert.throws(() => importEntries(account, deviceEntries(Array.from({ length: 40 }, (_, n) => String(n)))));
});

test('lost response, competing edit and stale sign-in are handled separately', async t => {
  const local = { revision: 0, pending: true, entries: importEntries([], device) };
  let remote = { owner: 'user1', revision: 1, entries: local.entries };
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) =>
    init.method === 'POST' ? new Response('{}', { status: 409 }) : Response.json(remote));
  assert.equal((await sync('user1', local)).saved?.pending, false);
  remote = { ...remote, entries: [] };
  assert.deepEqual((await sync('user1', local)).conflict?.entries, []);
  await assert.rejects(sync('user2', local), /Account changed/);
});
