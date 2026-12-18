export type TelemetryEventName =
  | 'screen_view'
  | 'search'
  | 'plan_started'
  | 'plan_completed'
  | 'festival_matched'
  | 'place_opened'
  | 'story_played'
  | 'offline_pack_downloaded'
  | 'route_optimized'
  | 'budget_logged'
  | 'companion_opened'
  | 'safety_opened';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const CONSENT_STORAGE_KEY = 'aaroh.analytics_consent.v1';

let memoryConsent = false;

export function sanitizeTelemetryTag(tag?: string): string | undefined {
  if (!tag) return undefined;
  const cleaned = tag.trim().replace(/[^a-zA-Z0-9_:/ -]/g, '').slice(0, 48).trim();
  return cleaned || undefined;
}

export function readAnalyticsConsent(storage?: StorageLike | null): boolean {
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return memoryConsent;
  try {
    return store.getItem(CONSENT_STORAGE_KEY) === 'granted';
  } catch {
    return memoryConsent;
  }
}

export function writeAnalyticsConsent(consented: boolean, storage?: StorageLike | null): boolean {
  memoryConsent = consented;
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store) return consented;
  try {
    store.setItem(CONSENT_STORAGE_KEY, consented ? 'granted' : 'denied');
  } catch {
    // Session memory still keeps the caller's choice if localStorage is full/blocked.
  }
  return consented;
}

export function buildConsentedBatch(
  name: TelemetryEventName,
  tag?: string,
  storage?: StorageLike | boolean | null
): { consented: true; events: Array<{ name: TelemetryEventName; tag?: string }> } | null {
  if (!(typeof storage === "boolean" ? storage : readAnalyticsConsent(storage))) return null;
  const cleanTag = sanitizeTelemetryTag(tag);
  return {
    consented: true,
    events: [{ name, ...(cleanTag ? { tag: cleanTag } : {}) }],
  };
}
