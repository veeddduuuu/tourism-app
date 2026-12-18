import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { once } from 'node:events';
import {
  clearTrailsCache,
  findTrailById,
  listTrails,
  loadPublishedTrails,
  resolveTrailWithCatalog,
} from './service';
import { filterPublishableTrails, inspectTrailCompleteness, validateTrailRoute } from './validator';
import type { CatalogPlaceSummary } from './types';

const ROUTES_PATH = path.resolve(__dirname, '../../content/trails/routes.json');

test('published trails catalog validates cleanly and covers all 6 themes', () => {
  clearTrailsCache();
  const raw = JSON.parse(fs.readFileSync(ROUTES_PATH, 'utf8')) as unknown[];
  const { published, rejected } = filterPublishableTrails(raw);
  assert.deepEqual(rejected, []);
  assert.equal(published.length, 6);

  const themes = new Set(published.map((t) => t.theme));
  assert.deepEqual(
    themes,
    new Set(['heritage', 'food', 'market', 'cinema', 'architecture', 'textile'])
  );

  for (const trail of published) {
    assert.ok(trail.sources.length >= 1, `${trail.id} must be sourced`);
    assert.equal(trail.optionalStamp.manualOnly, true, `${trail.id} stamp must stay manualOnly`);
  }
});

test('validator rejects unsourced, draft, and partial-coordinate routes', () => {
  const valid = loadPublishedTrails()[0];
  assert.equal(validateTrailRoute(valid).valid, true);

  const unsourced = { ...valid, id: 'unsourced', slug: 'unsourced', sources: [] };
  const unsourcedCheck = validateTrailRoute(unsourced);
  assert.equal(unsourcedCheck.valid, false);
  assert.ok(unsourcedCheck.reasons.some((r) => r.includes('no sources')));

  const draft = { ...valid, id: 'draft-1', slug: 'draft-1', status: 'draft' };
  const draftCheck = validateTrailRoute(draft);
  assert.equal(draftCheck.valid, false);
  assert.ok(draftCheck.reasons.some((r) => r.includes('published')));

  const partialCoords = {
    ...valid,
    id: 'partial-coords',
    slug: 'partial-coords',
    stops: valid.stops.map((s, idx) => (idx === 1 ? { ...s, lng: null } : s)),
  };
  const partialCheck = validateTrailRoute(partialCoords);
  assert.equal(partialCheck.valid, false);
  assert.ok(partialCheck.reasons.some((r) => r.includes('partial coordinates')));

  const filtered = filterPublishableTrails([valid, unsourced, draft]);
  assert.equal(filtered.published.length, 1);
  assert.equal(filtered.rejected.length, 2);
});

test('completeness inspector reports missing coordinates, durations, and hours honestly', () => {
  const varanasi = findTrailById('varanasi-textiles');
  assert.ok(varanasi);
  const report = inspectTrailCompleteness(varanasi);
  assert.equal(report.totalStops, 4);
  assert.equal(report.mappedCoordsStops, 3);
  assert.equal(report.missingCoordsStops, 1);
  assert.ok(report.missingDurationStops >= 1);
  assert.ok(report.missingHoursStops >= 1);
  assert.ok(report.warnings.some((w) => w.includes('omitted from map pins')));
});

test('resolveTrailWithCatalog links matching catalog places and leaves editorial stops distinct', () => {
  const jaipur = findTrailById('jaipur-architecture');
  assert.ok(jaipur);

  const catalogPlaces: CatalogPlaceSummary[] = [
    {
      id: 'dc74ef89-3076-44ec-9c3d-961ffc6373ff',
      name: 'Hawa Mahal',
      category: 'heritage',
      lat: 26.9239,
      lng: 75.8267,
      rating: 4.8,
      entryFee: 200,
      timings: '09:00 - 16:30',
      historyBrief: 'Palace of Winds in Jaipur.',
      images: [],
      wikipediaUrl: 'https://en.wikipedia.org/wiki/Hawa_Mahal',
      cityName: 'Jaipur',
      stateName: 'Rajasthan',
    },
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Amber Fort',
      category: 'fort',
      lat: 26.9855,
      lng: 75.8513,
      rating: 4.8,
      entryFee: 100,
      timings: '08:00 - 17:30',
      historyBrief: 'Hilltop fort above Maota Lake.',
      images: [],
      wikipediaUrl: null,
      cityName: 'Jaipur',
      stateName: 'Rajasthan',
    },
  ];

  const resolved = resolveTrailWithCatalog(jaipur, catalogPlaces);
  assert.equal(resolved.catalogResolved, true);
  assert.equal(resolved.stops[0].catalogLinked, true);
  assert.equal(resolved.stops[0].catalogPlace?.id, 'dc74ef89-3076-44ec-9c3d-961ffc6373ff');
  assert.equal(resolved.stops[3].catalogLinked, false);
  assert.equal(resolved.stops[4].catalogLinked, true);
  assert.equal(resolved.completeness.catalogLinkedStops, 2);
});

test('listTrails filters by theme, city, and search query', () => {
  const pune = listTrails({ city: 'Pune' });
  assert.equal(pune.length, 2);
  const misal = listTrails({ theme: 'food', search: 'misal' });
  assert.equal(misal.length, 1);
  assert.equal(misal[0].id, 'pune-misal-breakfast');
});

test('isolated trails Express router serves list, detail, completeness, and 404 without DB', async () => {
  process.env.DATABASE_URL = 'postgresql://test:test@db.invalid/test';
  const trailsRouter = (await import('./router')).default;
  const app = express();
  app.use('/api/trails', trailsRouter);

  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}/api/trails`;

    const listRes = await fetch(`${base}?theme=heritage`);
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as { data: Array<{ id: string }>; total: number };
    assert.equal(listBody.total, 1);
    assert.equal(listBody.data[0].id, 'peshwa-pune-heritage');

    const detailRes = await fetch(`${base}/varanasi-textiles`);
    assert.equal(detailRes.status, 200);
    const detailBody = (await detailRes.json()) as {
      id: string;
      catalogResolved: boolean;
      completeness: { missingCoordsStops: number };
    };
    assert.equal(detailBody.id, 'varanasi-textiles');
    assert.equal(detailBody.catalogResolved, false);
    assert.equal(detailBody.completeness.missingCoordsStops, 1);

    const compRes = await fetch(`${base}/pune-misal-breakfast/completeness`);
    assert.equal(compRes.status, 200);
    const compBody = (await compRes.json()) as { completeness: { missingDurationStops: number } };
    assert.ok(compBody.completeness.missingDurationStops >= 1);

    const missingRes = await fetch(`${base}/nonexistent-trail`);
    assert.equal(missingRes.status, 404);
  } finally {
    server.close();
  }
});
