import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { StoryContext } from './catalog';
import {
  finalizeGroundedStory,
  hasStoryMaterial,
  storyFactsBlock,
  storyFallbackNotice,
} from './storyGrounding';

const ctx: StoryContext = {
  places: [
    { ref: 'P1', id: 'p-amber', name: 'Amber Fort', city: 'Jaipur', brief: 'Built by Raja Man Singh I in 1592.' },
    { ref: 'P2', id: 'p-hawa', name: 'Hawa Mahal', city: 'Jaipur', brief: 'Palace of Winds, built in 1799.' },
  ],
  history: [
    {
      ref: 'H1',
      id: 'h-1727',
      title: 'Founding of Jaipur',
      year: 1727,
      era: 'medieval',
      description: 'Sawai Jai Singh II founds the planned city.',
      placeName: 'Amber Fort',
    },
  ],
  version: 'v1',
};

test('facts block lists refs for places and history', () => {
  const block = storyFactsBlock(ctx);
  assert.match(block, /P1 \| Amber Fort/);
  assert.match(block, /H1 \| 1727 \| Founding of Jaipur/);
});

test('monument is forced onto a catalog place', () => {
  const story = finalizeGroundedStory(
    { title: 'Winds', monument: 'The hawa mahal', narration: 'Close your eyes…', sources: ['P2'] },
    ctx
  );
  assert.equal(story.monument, 'Hawa Mahal');

  const invented = finalizeGroundedStory(
    { title: 'x', monument: 'Taj Mahal', narration: 'You stand below Amber Fort at dawn…' },
    ctx
  );
  assert.equal(invented.monument, 'Amber Fort');
});

test('sources keep only retrieved refs and include the monument', () => {
  const story = finalizeGroundedStory(
    { title: 'x', monument: 'Hawa Mahal', narration: 'y', sources: ['H1', 'P9', 'h1'] },
    ctx
  );
  assert.deepEqual(
    story.sources.map((s) => [s.type, s.id]),
    [
      ['history', 'h-1727'],
      ['place', 'p-hawa'],
    ]
  );
});

test('missing narration is an error, empty catalog has no material', () => {
  assert.throws(() => finalizeGroundedStory({ title: 'x', monument: 'Amber Fort' }, ctx));
  assert.equal(hasStoryMaterial({ places: [], history: [], version: 'empty' }), false);
  assert.equal(hasStoryMaterial(null), false);
});

test('one retrieved row is below the evidence threshold', () => {
  const thin: StoryContext = { places: [ctx.places[0]], history: [], version: 'v1' };
  assert.equal(hasStoryMaterial(thin), false);
  assert.equal(hasStoryMaterial(thin, 1), true);
  assert.equal(hasStoryMaterial(ctx), true);
  assert.match(storyFallbackNotice(1), /only 1 catalog entry/);
  assert.match(storyFallbackNotice(0), /no catalog entries/);
});
