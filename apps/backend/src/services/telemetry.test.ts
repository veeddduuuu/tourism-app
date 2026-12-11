import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TelemetryRegistry,
  normalizeTelemetryPath,
  telemetryBatchSchema,
} from './telemetry';

test('normalizeTelemetryPath strips query params, coordinates and UUIDs', () => {
  assert.equal(
    normalizeTelemetryPath('/api/weather?lat=26.91&lng=75.78'),
    '/api/weather'
  );
  assert.equal(
    normalizeTelemetryPath('/api/places/54cde5ea-13b6-4c93-89f5-73cbaea76648/nearby?radiusKm=10'),
    '/api/places/:id/nearby'
  );
  assert.equal(
    normalizeTelemetryPath('/api/trips/42'),
    '/api/trips/:num'
  );
});

test('TelemetryRegistry aggregates request metrics and caps recent 5xx errors', () => {
  const reg = new TelemetryRegistry();
  reg.recordRequest({ method: 'GET', url: '/api/places?state=Rajasthan', status: 200, durationMs: 40, requestId: 'r1' });
  reg.recordRequest({ method: 'GET', url: '/api/places?state=Kerala', status: 200, durationMs: 80, requestId: 'r2' });
  for (let i = 0; i < 35; i++) {
    reg.recordRequest({ method: 'POST', url: `/api/trips/54cde5ea-13b6-4c93-89f5-73cbaea76648`, status: 502, durationMs: 120, requestId: `err-${i}` });
  }

  const out = reg.summary();
  assert.equal(out.requests.total, 37);
  assert.equal(out.requests.status2xx, 2);
  assert.equal(out.requests.status5xx, 35);
  assert.equal(out.recentErrors.length, 30);
  assert.equal(out.recentErrors[0].requestId, 'err-34');
  assert.equal(out.recentErrors[0].route, '/api/trips/:id');
  const placesRoute = out.routes.find((r) => r.route === '/api/places');
  assert.equal(placesRoute?.avgMs, 60);
  assert.equal(placesRoute?.maxMs, 80);
});

test('telemetryBatchSchema rejects unconsented or disallowed telemetry events', () => {
  assert.equal(
    telemetryBatchSchema.safeParse({ consented: false, events: [{ name: 'screen_view' }] }).success,
    false
  );
  assert.equal(
    telemetryBatchSchema.safeParse({ consented: true, events: [{ name: 'not_allowed_event' }] }).success,
    false
  );
  assert.equal(
    telemetryBatchSchema.safeParse({ consented: true, events: [{ name: 'search', tag: 'bad?query=secret' }] }).success,
    false
  );
  const parsed = telemetryBatchSchema.parse({
    consented: true,
    events: [{ name: 'festival_matched', tag: 'Rajasthan' }],
  });
  const reg = new TelemetryRegistry();
  assert.equal(reg.recordConsentedEvents(parsed.events), 1);
  assert.equal(reg.summary().consentedEvents['festival_matched:Rajasthan'], 1);
});
