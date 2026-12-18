import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSENT_STORAGE_KEY,
  buildConsentedBatch,
  readAnalyticsConsent,
  sanitizeTelemetryTag,
  writeAnalyticsConsent,
  type StorageLike,
} from './telemetry';

function makeStorage(initial: Record<string, string> = {}): StorageLike {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

test('analytics consent defaults to denied and drops telemetry batches until granted', () => {
  const storage = makeStorage();
  assert.equal(readAnalyticsConsent(storage), false);
  assert.equal(buildConsentedBatch('screen_view', 'home', storage), null);

  writeAnalyticsConsent(true, storage);
  assert.equal(storage.getItem(CONSENT_STORAGE_KEY), 'granted');
  assert.equal(readAnalyticsConsent(storage), true);
  assert.deepEqual(buildConsentedBatch('festival_matched', 'Rajasthan', storage), {
    consented: true,
    events: [{ name: 'festival_matched', tag: 'Rajasthan' }],
  });

  writeAnalyticsConsent(false, storage);
  assert.equal(readAnalyticsConsent(storage), false);
  assert.equal(buildConsentedBatch('screen_view', 'home', storage), null);
});

test('sanitizeTelemetryTag strips unsafe query characters and caps length', () => {
  assert.equal(sanitizeTelemetryTag('Jaipur?token=secret&x=1'), 'Jaipurtokensecretx1');
  assert.equal(sanitizeTelemetryTag('   '), undefined);
  assert.equal(sanitizeTelemetryTag('a'.repeat(80))?.length, 48);
});

test("device consent takes precedence over remembered browser consent", () => {
  assert.equal(buildConsentedBatch("screen_view", "home", false), null);
  assert.equal(buildConsentedBatch("screen_view", "home", true)?.events[0].tag, "home");
});
