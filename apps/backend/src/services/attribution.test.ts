import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeAttribution } from './attribution';

test('ingested Wikipedia brief carries CC BY-SA credit and the article link', () => {
  const a = placeAttribution({
    source: 'wikidata+wikipedia',
    wikipediaUrl: 'https://en.wikipedia.org/wiki/Hawa_Mahal',
    images: ['https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal.jpg/800px-x.jpg'],
  });
  assert.equal(a?.license, 'CC BY-SA 4.0');
  assert.equal(a?.url, 'https://en.wikipedia.org/wiki/Hawa_Mahal');
  assert.match(a?.imageCredit ?? '', /Wikimedia Commons/);
});

test('seed text with a wiki link is a reference, not a licensed extract', () => {
  const a = placeAttribution({
    source: null,
    wikipediaUrl: 'https://en.wikipedia.org/wiki/Amber_Fort',
    images: ['https://images.unsplash.com/photo-1.jpg'],
  });
  assert.equal(a?.text, 'Read more on Wikipedia');
  assert.equal(a?.license, null);
  assert.equal(a?.imageCredit, null);
});

test('no link and no Commons image means nothing to credit', () => {
  assert.equal(placeAttribution({ source: null, wikipediaUrl: null, images: null }), null);
});
