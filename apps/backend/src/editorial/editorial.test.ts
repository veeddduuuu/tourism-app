import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { requestContext } from '../middleware/requestContext';
import { errorHandler } from '../middleware/errorHandler';
import { EDITORIAL_KINDS, type EditorialEntry } from './types';
import {
  buildCatalogReferenceIndex,
  loadCinemaAssetsPack,
  loadEditorialPack,
  validateEditorialEntry,
  validateEditorialPack,
} from './validator';
import {
  applyCorrection,
  expireStaleEntries,
  selectDailyEditorial,
  withdrawEntry,
} from './publisher';
import { createEditorialRouter } from './router';

const EVAL_DATE = new Date('2026-12-19T09:00:00+05:30');

test('validates real Pune/Maharashtra set, Rajasthan second region, all six kinds, and cinema credits', () => {
  const rawEntries = loadEditorialPack();
  const rawCinema = loadCinemaAssetsPack();
  const report = validateEditorialPack(rawEntries, rawCinema, { now: EVAL_DATE });

  assert.equal(report.rejectedCount, 0);
  assert.deepEqual(report.cinemaErrors, []);
  assert.equal(report.cinemaAssetCount, 6);
  assert.ok(report.withdrawnCount >= 1);

  const puneOrMh = report.publishableEntries.filter(
    (e) => e.location.city === 'Pune' || e.location.state === 'Maharashtra'
  );
  const rajasthan = report.publishableEntries.filter(
    (e) => e.location.state === 'Rajasthan'
  );
  assert.ok(puneOrMh.length >= 5, 'Expected real Pune/Maharashtra editorial entries');
  assert.ok(rajasthan.length >= 4, 'Expected second region (Rajasthan) editorial entries');

  const kindsPresent = new Set(report.publishableEntries.map((e) => e.kind));
  for (const kind of EDITORIAL_KINDS) {
    assert.ok(kindsPresent.has(kind), `Expected publishable entry of kind ${kind}`);
  }
});

test('rejects missing rights, unverified rights, missing altText, and expired event promotion', () => {
  const rawEntries = loadEditorialPack();
  const rawCinema = loadCinemaAssetsPack();
  const index = buildCatalogReferenceIndex(
    rawCinema as Parameters<typeof buildCatalogReferenceIndex>[0]
  );
  const base = structuredClone(rawEntries[0]) as Record<string, unknown>;

  // 1. Missing rights
  const noRights = structuredClone(base);
  delete noRights.rights;
  const resNoRights = validateEditorialEntry(noRights, { now: EVAL_DATE, catalogIndex: index });
  assert.equal(resNoRights.result.valid, false);
  assert.equal(resNoRights.result.publishable, false);
  assert.ok(resNoRights.result.errors.some((e) => e.code === 'missing_rights'));

  // 2. Unverified rights
  const unverifiedRights = structuredClone(base) as unknown as EditorialEntry;
  unverifiedRights.rights = { ...unverifiedRights.rights, verified: false };
  const resUnverified = validateEditorialEntry(unverifiedRights, {
    now: EVAL_DATE,
    catalogIndex: index,
  });
  assert.equal(resUnverified.result.valid, false);
  assert.ok(resUnverified.result.errors.some((e) => e.code === 'unverified_rights'));

  // 3. Missing / generic altText
  const genericAlt = structuredClone(base) as unknown as EditorialEntry;
  genericAlt.altText = 'image';
  const resAlt = validateEditorialEntry(genericAlt, { now: EVAL_DATE, catalogIndex: index });
  assert.equal(resAlt.result.valid, false);

  // 4. Expired event promotion (e.g. Sept 2026 festival checked on Dec 19, 2026)
  const expiredFestival = structuredClone(base) as unknown as EditorialEntry;
  expiredFestival.id = 'ed:mh:state:expired-ganesh-2026';
  expiredFestival.dateValidity = {
    evergreen: false,
    eventType: 'festival',
    startsAt: '2026-09-10T00:00:00Z',
    endsAt: '2026-09-25T23:59:59Z',
  };
  const resExpired = validateEditorialEntry(expiredFestival, {
    now: EVAL_DATE,
    catalogIndex: index,
  });
  assert.equal(resExpired.result.valid, false);
  assert.equal(resExpired.result.publishable, false);
  assert.equal(resExpired.result.statusEffective, 'expired');
  assert.ok(resExpired.result.errors.some((e) => e.code === 'expired_event_promotion'));

  // 5. Statewide content masquerading with a city filter
  const fakeCityScope = structuredClone(base) as unknown as EditorialEntry;
  fakeCityScope.location = { scope: 'state', state: 'Maharashtra', city: 'Pune' };
  const resScope = validateEditorialEntry(fakeCityScope, {
    now: EVAL_DATE,
    catalogIndex: index,
  });
  assert.equal(resScope.result.valid, false);
  assert.ok(resScope.result.errors.some((e) => e.code === 'state_scope_has_city'));
});

test('demonstrates deterministic daily rotation and quiet-day evergreen scheduling', () => {
  const rawEntries = loadEditorialPack();
  const rawCinema = loadCinemaAssetsPack();

  const day1A = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: new Date('2026-12-19T10:00:00+05:30'),
    limit: 6,
  });
  const day1B = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: new Date('2026-12-19T21:00:00+05:30'),
    limit: 6,
  });
  assert.deepEqual(
    day1A.items.map((i) => i.sourceId),
    day1B.items.map((i) => i.sourceId),
    'Same IST calendar day must produce identical order'
  );

  // Check multiple days produce deterministic rotation across days
  const seenOrders = new Set<string>();
  for (let day = 19; day <= 25; day += 1) {
    const res = selectDailyEditorial(rawEntries, rawCinema, {
      city: 'Pune',
      date: new Date(`2026-12-${day}T10:00:00+05:30`),
      limit: 6,
    });
    seenOrders.add(res.items.map((i) => i.sourceId).join(','));
  }
  assert.ok(seenOrders.size > 1, 'Daily rotation should vary across different calendar dates');

  // Quiet-day mode serves only evergreen content
  const quiet = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: EVAL_DATE,
    quietDay: true,
    limit: 10,
  });
  assert.ok(quiet.items.length > 0);
  assert.ok(quiet.items.every((item) => item.validityWindow.evergreen === true));
  assert.ok(
    !quiet.items.some((item) => item.sourceId === 'ed:mh:pune:tip-sahyadri-winter'),
    'Time-bound seasonal entry should be excluded in quiet-day evergreen mode'
  );
});

test('supports correction audit, expiry transitions, and withdrawal suppression', () => {
  const rawEntries = loadEditorialPack() as EditorialEntry[];
  const rawCinema = loadCinemaAssetsPack();

  // Correction keeps entry publishable and increments version
  const target = rawEntries.find((e) => e.id === 'ed:mh:pune:cover-maratha-capital')!;
  const corrected = applyCorrection(
    target,
    { title: 'Pune: Shaniwar Wada and the Sahyadri ghats' },
    'Tightened editorial headline for clarity',
    '2026-12-19T08:00:00Z',
    'title'
  );
  assert.equal(corrected.status, 'corrected');
  assert.equal(corrected.version, target.version + 1);
  assert.equal(corrected.corrections?.length, 1);

  const correctedCheck = validateEditorialEntry(corrected, {
    now: EVAL_DATE,
    catalogIndex: buildCatalogReferenceIndex(
      rawCinema as Parameters<typeof buildCatalogReferenceIndex>[0]
    ),
  });
  assert.equal(correctedCheck.result.publishable, true);

  // Withdrawal removes an item immediately from rotation
  const puneItems = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: EVAL_DATE,
    limit: 10,
  });
  assert.ok(
    !puneItems.items.some((i) => i.sourceId === 'ed:mh:pune:withdrawn-deprecated-walk'),
    'Pack-withdrawn entry must never be published'
  );

  const firstPune = puneItems.items.find((i) => i.geographicScope.city === 'Pune')!;
  const updatedPack = rawEntries.map((e) =>
    e.id === firstPune.sourceId
      ? withdrawEntry(e, 'Withdrawn during editorial audit', '2026-12-19T08:30:00Z')
      : e
  );
  const afterWithdraw = selectDailyEditorial(updatedPack, rawCinema, {
    city: 'Pune',
    date: EVAL_DATE,
    limit: 10,
  });
  assert.ok(!afterWithdraw.items.some((i) => i.sourceId === firstPune.sourceId));

  // Expiry transition marks past-window entries expired and removes them
  const futureCheck = expireStaleEntries(rawEntries, new Date('2027-04-01T00:00:00Z'));
  const expiredSeasonal = futureCheck.find((e) => e.id === 'ed:mh:pune:tip-sahyadri-winter')!;
  assert.equal(expiredSeasonal.status, 'expired');
  const afterExpiry = selectDailyEditorial(futureCheck, rawCinema, {
    city: 'Pune',
    date: new Date('2027-04-01T10:00:00+05:30'),
    limit: 10,
  });
  assert.ok(!afterExpiry.items.some((i) => i.sourceId === 'ed:mh:pune:tip-sahyadri-winter'));
});

test('demonstrates geographic fallback from city to state to All India without masquerading scope', () => {
  const rawEntries = loadEditorialPack() as EditorialEntry[];
  const rawCinema = loadCinemaAssetsPack();

  // 1. Pune has city-scoped content -> fallbackUsed: 'none'
  const puneResult = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: EVAL_DATE,
    fillToLimit: false,
    limit: 6,
  });
  assert.equal(puneResult.fallbackUsed, 'none');
  assert.equal(puneResult.resolvedState, 'Maharashtra');
  assert.ok(puneResult.items.length > 0);
  assert.ok(puneResult.items.every((i) => i.geographicScope.scope === 'city' && i.geographicScope.city === 'Pune'));

  // 2. Withdraw all Pune city items -> falls back to Maharashtra state items
  const puneCityIds = rawEntries
    .filter((e) => e.location.city === 'Pune')
    .map((e) => e.id);
  const puneFallback = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Pune',
    date: EVAL_DATE,
    withdrawnIds: puneCityIds,
    fillToLimit: false,
    limit: 6,
  });
  assert.equal(puneFallback.fallbackUsed, 'city_to_state');
  assert.ok(puneFallback.scopeNotice?.includes('Maharashtra'));
  assert.ok(puneFallback.items.every((i) => i.geographicScope.scope === 'state' && i.geographicScope.city === null));

  // 3. City in a catalog state without city or state editorial entries -> All-India evergreen fallback
  const guwahatiFallback = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Guwahati',
    date: EVAL_DATE,
    limit: 4,
  });
  assert.equal(guwahatiFallback.resolvedState, 'Assam');
  assert.equal(guwahatiFallback.fallbackUsed, 'city_to_india');
  assert.ok(guwahatiFallback.items.length > 0);
  assert.ok(guwahatiFallback.items.every((i) => i.geographicScope.scope === 'india'));
});

test('preserves cinema material and credits on related stories and serves isolated HTTP router', async () => {
  const rawEntries = loadEditorialPack();
  const rawCinema = loadCinemaAssetsPack();

  const jaipur = selectDailyEditorial(rawEntries, rawCinema, {
    city: 'Jaipur',
    date: EVAL_DATE,
    limit: 6,
  });
  const hawaMahal = jaipur.items.find((i) => i.sourceId === 'ed:rj:jaipur:cover-hawa-mahal');
  assert.ok(hawaMahal);
  assert.equal(hawaMahal.cinemaMaterial.length, 1);
  assert.equal(hawaMahal.cinemaMaterial[0].author, 'Donvikro');
  assert.equal(hawaMahal.cinemaMaterial[0].license, 'CC BY-SA 4.0');
  assert.ok(hawaMahal.cinemaMaterial[0].routes.includes('/cinema'));

  const app = express();
  app.use(requestContext);
  app.use('/editorial', createEditorialRouter());
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}/editorial`;

    const dailyRes = await fetch(`${base}/daily?city=Pune&date=2026-12-19&limit=4`);
    assert.equal(dailyRes.status, 200);
    const dailyJson = (await dailyRes.json()) as { resolvedState: string; items: unknown[] };
    assert.equal(dailyJson.resolvedState, 'Maharashtra');
    assert.equal(dailyJson.items.length, 4);

    const cinemaRes = await fetch(`${base}/cinema?state=Uttar%20Pradesh`);
    assert.equal(cinemaRes.status, 200);
    const cinemaJson = (await cinemaRes.json()) as { items: Array<{ id: string }> };
    assert.equal(cinemaJson.items.length, 2);

    const withdrawnItemRes = await fetch(`${base}/items/ed:mh:pune:withdrawn-deprecated-walk`);
    assert.equal(withdrawnItemRes.status, 404);

    const badQueryRes = await fetch(`${base}/daily?date=not-a-date`);
    assert.equal(badQueryRes.status, 400);
  } finally {
    server.close();
  }
});
