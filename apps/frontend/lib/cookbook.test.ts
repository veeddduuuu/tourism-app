import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COOKBOOK_LIMIT,
  COOKBOOK_REMOVED_LIMIT,
  EMPTY_COOKBOOK,
  decodeCookbook,
  dismissRemovedCookbook,
  encodeCookbook,
  removeFromCookbook,
  restoreToCookbook,
  saveToCookbook,
  type CookbookEntry,
} from './cookbook';

const sampleDish = (id: string, recordKind: CookbookEntry['recordKind'] = 'recipe') => ({
  id,
  name: `Dish ${id}`,
  stateName: 'Maharashtra',
  category: 'veg',
  prepTime: 30,
  difficulty: 'Medium',
  imageUrl: null,
  recordKind,
});

test('saves, removes, and restores a dish while preserving reload roundtrip', () => {
  const saved = saveToCookbook(EMPTY_COOKBOOK, sampleDish('1', 'recipe'), '2026-12-19T10:00:00.000Z');
  assert.equal(saved.saved.length, 1);
  assert.equal(saved.removed.length, 0);

  const removed = removeFromCookbook(saved, '1', '2026-12-19T10:05:00.000Z');
  assert.equal(removed.saved.length, 0);
  assert.equal(removed.removed.length, 1);
  assert.equal(removed.removed[0]?.removedAt, '2026-12-19T10:05:00.000Z');

  // Reload roundtrip preserves both saved and removed-for-restore lists.
  const reloaded = decodeCookbook(encodeCookbook(removed));
  assert.equal(reloaded.saved.length, 0);
  assert.equal(reloaded.removed.length, 1);

  const restored = restoreToCookbook(reloaded, '1', '2026-12-19T10:06:00.000Z');
  assert.equal(restored.saved.length, 1);
  assert.equal(restored.removed.length, 0);
  assert.equal(restored.saved[0]?.removedAt, undefined);
});

test('saving an existing dish updates unknown recordKind without duplicating', () => {
  const first = saveToCookbook(EMPTY_COOKBOOK, sampleDish('1', 'recipe'), '2026-12-19T10:00:00.000Z');
  const second = saveToCookbook(first, sampleDish('1', 'unknown'), '2026-12-19T11:00:00.000Z');
  assert.equal(second.saved.length, 1);
  assert.equal(second.saved[0]?.recordKind, 'recipe');
  assert.equal(second.saved[0]?.savedAt, '2026-12-19T10:00:00.000Z');
});

test('dismissRemovedCookbook clears only the specified removed dish', () => {
  let state = saveToCookbook(EMPTY_COOKBOOK, sampleDish('1'));
  state = saveToCookbook(state, sampleDish('2'));
  state = removeFromCookbook(state, '1');
  state = removeFromCookbook(state, '2');
  const next = dismissRemovedCookbook(state, '1');
  assert.deepEqual(
    next.removed.map((item) => item.id),
    ['2'],
  );
});

test('rejects corrupt or oversized cookbook payloads instead of silently dropping entries', () => {
  assert.deepEqual(decodeCookbook(null), EMPTY_COOKBOOK);
  assert.throws(() => decodeCookbook('{not-json'));
  assert.throws(() => decodeCookbook(JSON.stringify({ version: 2, saved: [], removed: [] })));
  assert.throws(() =>
    decodeCookbook(
      JSON.stringify({
        version: 1,
        saved: [sampleDish('1'), sampleDish('1')].map((item) => ({
          ...item,
          savedAt: '2026-12-19T10:00:00.000Z',
        })),
        removed: [],
      }),
    ),
  );
});

test('enforces cookbook capacity limits and caps removed history', () => {
  let state = EMPTY_COOKBOOK;
  for (let i = 0; i < COOKBOOK_LIMIT; i += 1) {
    state = saveToCookbook(state, sampleDish(`d-${i}`), '2026-12-19T10:00:00.000Z');
  }
  assert.throws(() => saveToCookbook(state, sampleDish('overflow')));

  for (let i = 0; i < COOKBOOK_REMOVED_LIMIT + 3; i += 1) {
    state = removeFromCookbook(state, `d-${i}`, '2026-12-19T10:05:00.000Z');
  }
  assert.equal(state.removed.length, COOKBOOK_REMOVED_LIMIT);
});
