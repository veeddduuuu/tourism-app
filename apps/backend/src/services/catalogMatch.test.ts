import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aliasCities, destinationTokens } from './catalogMatch';

test('old city names resolve to catalog cities', () => {
  assert.deepEqual(aliasCities('Mysore'), ['Mysuru']);
  assert.deepEqual(aliasCities('3 days in Bombay and Old Goa'), ['Mumbai', 'Panaji']);
  assert.deepEqual(aliasCities('Banaras, India'), ['Varanasi']);
});

test('aliases match whole words only', () => {
  assert.deepEqual(aliasCities('Kashiwa'), []);
  assert.deepEqual(aliasCities('Jaipur'), []);
});

test('destination tokens split multi-city strings and drop "India"', () => {
  assert.deepEqual(destinationTokens('Jaipur, Udaipur & Jodhpur, India'), [
    'Jaipur, Udaipur & Jodhpur, India',
    'Jaipur',
    'Udaipur',
    'Jodhpur',
  ]);
});
