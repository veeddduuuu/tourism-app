import test from 'node:test';
import assert from 'node:assert/strict';
import { translate, translationCapability } from './bhashini';

test('translation distinguishes invalid pairs, identity and missing credentials', async () => {
  const key = process.env.BHASHINI_API_KEY;
  delete process.env.BHASHINI_API_KEY;
  try {
    assert.equal((await translationCapability('hi','en')).supported, false);
    assert.equal((await translate('hello','en','en')).translatedText, 'hello');
    await assert.rejects(translate('hello','zz','hi'), { code: 'unsupported_language' });
    await assert.rejects(translate('hello','en','hi'), { code: 'not_configured' });
  } finally {
    if (key !== undefined) process.env.BHASHINI_API_KEY = key;
  }
});

import { chatLanguage, chatTurns } from './chatRequest';
test('local chat validates language and final user turn', () => {
  assert.equal(chatLanguage.parse('hi'), 'hi');
  assert.equal(chatLanguage.safeParse('xx').success, false);
  assert.equal(chatTurns.safeParse([{role:'assistant', content:'hello'}]).success, false);
  assert.equal(chatTurns.safeParse([{role:'user', content:' '}]).success, false);
});

import { visitMonths } from './tripFestivals';
test('festival lookup covers actual itinerary months across new year', () => {
  assert.deepEqual(visitMonths(['2026-12-30','2026-12-31','2027-01-01'].map(date=>({date}))),[12,1]);
});
