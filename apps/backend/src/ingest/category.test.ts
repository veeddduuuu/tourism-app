import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryFromClassIds, PLACE_CLASS_QIDS } from './category';

test('corrected class ids map to the right categories', () => {
  assert.equal(categoryFromClassIds(['Q337986']), 'temple'); // gurdwara (Golden Temple)
  assert.equal(categoryFromClassIds(['Q180987']), 'temple'); // stupa (Dhamek Stupa)
  assert.equal(categoryFromClassIds(['Q2613100']), 'temple'); // Jain temple (Dilwara)
  assert.equal(categoryFromClassIds(['Q34038']), 'nature'); // waterfall (Dudhsagar)
  assert.equal(categoryFromClassIds(['Q2393184']), 'hill'); // hill station (Munnar)
  assert.equal(categoryFromClassIds(['Q162875', 'Q381885']), 'heritage'); // Taj Mahal
  assert.equal(categoryFromClassIds(['Q1010155']), 'heritage'); // ghat
});

test('known-wrong ids stay out of the discovery list', () => {
  // Sauvignon blanc, roller coaster, lavoir, a speed skater, bookstore.
  for (const bad of ['Q44542', 'Q204832', 'Q1690211', 'Q234223', 'Q200764', 'Q1641208', 'Q18087']) {
    assert.equal((PLACE_CLASS_QIDS as readonly string[]).includes(bad), false, bad);
  }
});
