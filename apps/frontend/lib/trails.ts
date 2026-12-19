import type { Place } from '../services/contracts';
import type { TripPrefs } from '../stores/appStore';

export type TrailTheme =
  | 'heritage'
  | 'food'
  | 'cinema'
  | 'architecture'
  | 'textile'
  | 'market';

export const TRAIL_THEMES: readonly {
  id: TrailTheme;
  label: string;
  description: string;
}[] = [
  { id: 'heritage', label: 'Heritage', description: 'Palaces, wadas, and historic quarters' },
  { id: 'food', label: 'Food', description: 'Breakfast walks and culinary traditions' },
  { id: 'market', label: 'Markets', description: 'Historic bazaars and wholesale lanes' },
  { id: 'cinema', label: 'Cinema', description: 'Art Deco theatres and film landmarks' },
  { id: 'architecture', label: 'Architecture', description: 'Grid cities, observatories, and forts' },
  { id: 'textile', label: 'Textiles', description: 'Weaving quarters and brocade collections' },
];

export type TrailStatus = 'published' | 'draft';
export type TravelMode = 'walk' | 'auto' | 'transit' | 'unknown';

export interface TrailSource {
  title: string;
  publisher: string;
  url: string;
  license?: string | null;
  reviewedAt: string;
}

export interface TrailLinkedStory {
  title: string;
  summary: string;
  route: string;
  kind: 'history' | 'story' | 'food' | 'cinema' | 'textile' | 'place_hub';
  sourceTitle: string;
  sourceUrl?: string | null;
}

export interface TrailStop {
  id: string;
  order: number;
  name: string;
  catalogPlaceName?: string | null;
  catalogPlaceId?: string | null;
  role: string;
  summary: string;
  lat: number | null;
  lng: number | null;
  visitMinutes: number | null;
  travelMinutesFromPrev: number | null;
  travelModeFromPrev: TravelMode;
  distanceKmFromPrev: number | null;
  timings: string | null;
  entryFee: number | null;
  accessibilityNote: string | null;
  linkedStory?: TrailLinkedStory | null;
}

export interface TrailAccessibility {
  summary: string;
  stepFree: 'full' | 'partial' | 'limited' | 'unknown';
  terrain: string;
  restNotes: string;
  verified: boolean;
}

export interface TrailStamp {
  id: string;
  title: string;
  subtitle: string;
  manualOnly: true;
}

export interface TrailRoute {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  theme: TrailTheme;
  city: string;
  state: string;
  status: TrailStatus;
  bestTime: string;
  distanceKm: number | null;
  estimatedDurationMin: number | null;
  accessibility: TrailAccessibility;
  sources: TrailSource[];
  linkedStories: TrailLinkedStory[];
  optionalStamp: TrailStamp;
  stops: TrailStop[];
}

export interface ResolvedTrailStop extends TrailStop {
  catalogLinked: boolean;
  catalogPlace: Place | null;
}

export interface TrailStopMissingField {
  stopId: string;
  stopName: string;
  missing: (
    'coordinates' | 'visitDuration' | 'travelDuration' | 'hours' | 'accessibility' | 'catalogLink'
  )[];
}

export interface TrailDataCompleteness {
  totalStops: number;
  mappedCoordsStops: number;
  missingCoordsStops: number;
  missingDurationStops: number;
  missingHoursStops: number;
  missingAccessibilityStops: number;
  catalogLinkedStops: number;
  sourceCount: number;
  accessibilityVerified: boolean;
  stopIssues: TrailStopMissingField[];
  warnings: string[];
}

export interface EnrichedTrail {
  trail: TrailRoute;
  stops: ResolvedTrailStop[];
  catalogResolved: boolean;
  matchedCount: number;
  completeness: TrailDataCompleteness;
}

export type TrailStopStatus = 'pending' | 'completed' | 'skipped';

export interface TrailStopProgress {
  status: TrailStopStatus;
  updatedAt: string;
  skipReason?: string;
}

export interface ManualTrailStampRecord {
  stampId: string;
  title: string;
  subtitle: string;
  recordedAt: string;
  method: 'manual';
  countsTowardVerifiedBadges: false;
}

export interface TrailProgressRecord {
  trailId: string;
  activeStopIndex: number;
  stops: Record<string, TrailStopProgress>;
  manualStamp: ManualTrailStampRecord | null;
  startedAt: string;
  updatedAt: string;
}

export type TrailsProgressMap = Record<string, TrailProgressRecord>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface TrailMapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color: string;
  kind: 'current' | 'stop' | 'service';
}

export const TRAILS_PROGRESS_KEY = 'aaroh.trails-progress.v1';

const THEME_SET = new Set<TrailTheme>(TRAIL_THEMES.map((t) => t.id));
const UUID_RE = /^[a-f0-9-]{36}$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidHttpUrl(value: unknown): boolean {
  if (!isNonEmptyString(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateTrailRoute(raw: unknown): {
  valid: boolean;
  reasons: string[];
  trail?: TrailRoute;
} {
  const reasons: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reasons: ['Trail entry must be an object'] };
  }
  const t = raw as Record<string, unknown>;
  if (!isNonEmptyString(t.id)) reasons.push('Missing trail id');
  if (!isNonEmptyString(t.slug)) reasons.push('Missing trail slug');
  if (!isNonEmptyString(t.title)) reasons.push('Missing trail title');
  if (!isNonEmptyString(t.subtitle)) reasons.push('Missing trail subtitle');
  if (!isNonEmptyString(t.city)) reasons.push('Missing trail city');
  if (!isNonEmptyString(t.state)) reasons.push('Missing trail state');
  if (!THEME_SET.has(t.theme as TrailTheme)) reasons.push('Invalid trail theme');
  if (t.status !== 'published') reasons.push('Only published routes may be served');

  if (!Array.isArray(t.sources) || t.sources.length === 0) {
    reasons.push('Route has no sources; publish only sourced routes');
  } else {
    t.sources.forEach((src, i) => {
      const s = src as Record<string, unknown>;
      if (!s || !isNonEmptyString(s.title) || !isNonEmptyString(s.publisher) || !isValidHttpUrl(s.url)) {
        reasons.push(`Source #${i + 1} is incomplete`);
      }
    });
  }

  if (!t.optionalStamp || (t.optionalStamp as Record<string, unknown>).manualOnly !== true) {
    reasons.push('Trail optionalStamp must be manualOnly');
  }

  if (!Array.isArray(t.stops) || t.stops.length < 2) {
    reasons.push('Trail must include at least 2 stops');
  } else {
    const seen = new Set<string>();
    t.stops.forEach((stop, index) => {
      const s = stop as Record<string, unknown>;
      if (!s || !isNonEmptyString(s.id) || seen.has(s.id)) {
        reasons.push(`Invalid or duplicate stop at #${index + 1}`);
      } else {
        seen.add(s.id);
      }
      if (s?.order !== index + 1) reasons.push(`Stop order mismatch at #${index + 1}`);
      const latNull = s?.lat === null || s?.lat === undefined;
      const lngNull = s?.lng === null || s?.lng === undefined;
      if (latNull !== lngNull) reasons.push(`Partial coordinates at stop #${index + 1}`);
      if (!latNull && (typeof s.lat !== 'number' || !Number.isFinite(s.lat) || Math.abs(s.lat) > 90)) {
        reasons.push(`Invalid latitude at stop #${index + 1}`);
      }
      if (!lngNull && (typeof s.lng !== 'number' || !Number.isFinite(s.lng) || Math.abs(s.lng) > 180)) {
        reasons.push(`Invalid longitude at stop #${index + 1}`);
      }
    });
  }

  if (reasons.length > 0) return { valid: false, reasons };
  return { valid: true, reasons: [], trail: raw as TrailRoute };
}

export function filterPublishableTrails(rawList: unknown[]): {
  published: TrailRoute[];
  rejected: { id: string; reasons: string[] }[];
} {
  const published: TrailRoute[] = [];
  const rejected: { id: string; reasons: string[] }[] = [];
  const seen = new Set<string>();
  for (const item of rawList) {
    const id =
      item && typeof item === 'object' && isNonEmptyString((item as Record<string, unknown>).id)
        ? String((item as Record<string, unknown>).id)
        : 'unknown';
    const check = validateTrailRoute(item);
    if (!check.valid || !check.trail || seen.has(check.trail.id)) {
      rejected.push({ id, reasons: check.reasons.length ? check.reasons : ['Duplicate trail id'] });
      continue;
    }
    seen.add(check.trail.id);
    published.push(check.trail);
  }
  return { published, rejected };
}

function normalizeLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function matchStopToCatalogPlace(
  stop: TrailStop,
  trailCity: string,
  places: Place[]
): Place | null {
  if (stop.catalogPlaceId) {
    const byId = places.find((p) => p.id === stop.catalogPlaceId);
    if (byId) return byId;
  }
  const names = [stop.catalogPlaceName, stop.name]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeLabel);
  if (!names.length) return null;

  const cityNorm = normalizeLabel(trailCity);
  const cityPool = places.filter((p) => !p.cityName || normalizeLabel(p.cityName) === cityNorm);
  const pool = cityPool.length > 0 ? cityPool : places;

  for (const candidate of names) {
    const hit = pool.find((p) => normalizeLabel(p.name) === candidate);
    if (hit) return hit;
  }
  return null;
}

export function inspectTrailCompleteness(
  trail: Pick<TrailRoute, 'stops' | 'sources' | 'accessibility'>,
  resolvedStops?: ResolvedTrailStop[]
): TrailDataCompleteness {
  const stops = resolvedStops ?? trail.stops;
  let mappedCoordsStops = 0;
  let missingCoordsStops = 0;
  let missingDurationStops = 0;
  let missingHoursStops = 0;
  let missingAccessibilityStops = 0;
  let catalogLinkedStops = 0;
  const stopIssues: TrailStopMissingField[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const missing: TrailStopMissingField['missing'] = [];
    if (stop.lat !== null && stop.lng !== null) mappedCoordsStops += 1;
    else {
      missingCoordsStops += 1;
      missing.push('coordinates');
    }

    if (stop.visitMinutes === null) {
      missingDurationStops += 1;
      missing.push('visitDuration');
    }
    if (i > 0 && stop.travelMinutesFromPrev === null) {
      missing.push('travelDuration');
      if (stop.visitMinutes !== null) missingDurationStops += 1;
    }
    if (!stop.timings) {
      missingHoursStops += 1;
      missing.push('hours');
    }
    if (!stop.accessibilityNote) {
      missingAccessibilityStops += 1;
      missing.push('accessibility');
    }

    const linked = 'catalogLinked' in stop ? stop.catalogLinked : Boolean(stop.catalogPlaceId);
    if (linked) catalogLinkedStops += 1;
    else missing.push('catalogLink');

    if (missing.length > 0) {
      stopIssues.push({ stopId: stop.id, stopName: stop.name, missing });
    }
  }

  const warnings: string[] = [];
  if (missingCoordsStops > 0) {
    warnings.push(
      `${missingCoordsStops} ${missingCoordsStops === 1 ? 'stop has' : 'stops have'} no coordinates and ${missingCoordsStops === 1 ? 'is' : 'are'} omitted from the route map.`
    );
  }
  if (missingDurationStops > 0) {
    warnings.push(
      `${missingDurationStops} ${missingDurationStops === 1 ? 'stop or leg is' : 'stops or legs are'} missing duration data.`
    );
  }
  if (missingHoursStops > 0) {
    warnings.push(
      `${missingHoursStops} ${missingHoursStops === 1 ? 'stop has' : 'stops have'} no listed opening hours — confirm locally.`
    );
  }
  if (!trail.accessibility.verified) {
    warnings.push('Accessibility notes are editorial summaries and not yet field-verified.');
  }

  return {
    totalStops: stops.length,
    mappedCoordsStops,
    missingCoordsStops,
    missingDurationStops,
    missingHoursStops,
    missingAccessibilityStops,
    catalogLinkedStops,
    sourceCount: trail.sources.length,
    accessibilityVerified: trail.accessibility.verified,
    stopIssues,
    warnings,
  };
}

export function enrichTrailWithCatalogPlaces(
  trail: TrailRoute,
  places: Place[] | null
): EnrichedTrail {
  const pool = places ?? [];
  let matchedCount = 0;
  const stops: ResolvedTrailStop[] = trail.stops.map((stop) => {
    const match = places ? matchStopToCatalogPlace(stop, trail.city, pool) : null;
    if (!match) {
      return { ...stop, catalogLinked: false, catalogPlace: null };
    }
    matchedCount += 1;
    return {
      ...stop,
      catalogPlaceId: match.id,
      lat: stop.lat ?? match.lat,
      lng: stop.lng ?? match.lng,
      timings: stop.timings ?? match.timings,
      entryFee: stop.entryFee ?? match.entryFee,
      catalogLinked: true,
      catalogPlace: match,
    };
  });

  return {
    trail,
    stops,
    catalogResolved: places !== null,
    matchedCount,
    completeness: inspectTrailCompleteness(trail, stops),
  };
}

export function computeTrailDurations(
  stops: readonly Pick<TrailStop, 'visitMinutes' | 'travelMinutesFromPrev'>[],
  relaxedPace = false
) {
  let knownVisitMin = 0;
  let knownTravelMin = 0;
  let hasUnknownVisit = false;
  let hasUnknownTravel = false;

  stops.forEach((stop, index) => {
    if (stop.visitMinutes !== null) knownVisitMin += stop.visitMinutes;
    else hasUnknownVisit = true;

    if (index > 0) {
      if (stop.travelMinutesFromPrev !== null) knownTravelMin += stop.travelMinutesFromPrev;
      else hasUnknownTravel = true;
    }
  });

  const totalKnownMin = knownVisitMin + knownTravelMin;
  const relaxedTotalMin = Math.round(totalKnownMin * (relaxedPace ? 1.25 : 1));
  return {
    knownVisitMin,
    knownTravelMin,
    totalKnownMin,
    relaxedTotalMin,
    hasUnknownVisit,
    hasUnknownTravel,
  };
}

export function formatDurationMinutes(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return 'Duration unavailable';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

export function buildTrailMapMarkers(
  stops: readonly TrailStop[],
  record: TrailProgressRecord | null,
  activeStopIndex: number
): { markers: TrailMapMarker[]; omittedStops: TrailStop[] } {
  const markers: TrailMapMarker[] = [];
  const omittedStops: TrailStop[] = [];

  stops.forEach((stop, index) => {
    if (
      stop.lat === null ||
      stop.lng === null ||
      !Number.isFinite(stop.lat) ||
      !Number.isFinite(stop.lng) ||
      Math.abs(stop.lat) > 90 ||
      Math.abs(stop.lng) > 180
    ) {
      omittedStops.push(stop);
      return;
    }
    const status = record?.stops[stop.id]?.status ?? 'pending';
    const isActive = index === activeStopIndex;
    const color = isActive
      ? '#075B53'
      : status === 'completed'
        ? '#176342'
        : status === 'skipped'
          ? '#994323'
          : '#26376C';

    markers.push({
      id: stop.id,
      lat: stop.lat,
      lng: stop.lng,
      label: String(stop.order),
      color,
      kind: isActive ? 'current' : 'stop',
    });
  });

  return { markers, omittedStops };
}

export function trailStopDirectionsUrl(
  stop: Pick<TrailStop, 'name' | 'lat' | 'lng'>,
  city: string
): { url: string; mode: 'coordinates' | 'search' } {
  if (stop.lat !== null && stop.lng !== null && Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
    return {
      url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${stop.lat},${stop.lng}`)}&dir_action=navigate`,
      mode: 'coordinates',
    };
  }
  return {
    url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.name}, ${city}`)}`,
    mode: 'search',
  };
}

function firstPendingIndex(stops: TrailStop[], stopMap: Record<string, TrailStopProgress>): number {
  const idx = stops.findIndex((s) => (stopMap[s.id]?.status ?? 'pending') === 'pending');
  return idx >= 0 ? idx : 0;
}

export function ensureTrailProgress(
  map: TrailsProgressMap,
  trail: TrailRoute,
  now = new Date().toISOString()
): { map: TrailsProgressMap; record: TrailProgressRecord } {
  const existing = map[trail.id];
  if (existing) {
    return { map, record: existing };
  }
  const record: TrailProgressRecord = {
    trailId: trail.id,
    activeStopIndex: 0,
    stops: {},
    manualStamp: null,
    startedAt: now,
    updatedAt: now,
  };
  return { map: { ...map, [trail.id]: record }, record };
}

export function startOrResumeTrail(
  map: TrailsProgressMap,
  trail: TrailRoute,
  now = new Date().toISOString()
): { map: TrailsProgressMap; record: TrailProgressRecord; resumedStopIndex: number } {
  const { map: nextMap, record } = ensureTrailProgress(map, trail, now);
  const summary = computeTrailProgressSummary(trail, record);
  const targetIndex =
    summary.nextPendingStop !== null
      ? trail.stops.findIndex((s) => s.id === summary.nextPendingStop?.id)
      : Math.max(0, Math.min(record.activeStopIndex, trail.stops.length - 1));
  const clamped = targetIndex >= 0 ? targetIndex : 0;
  const updated: TrailProgressRecord = {
    ...record,
    activeStopIndex: clamped,
    updatedAt: now,
  };
  return {
    map: { ...nextMap, [trail.id]: updated },
    record: updated,
    resumedStopIndex: clamped,
  };
}

export function completeTrailStop(
  map: TrailsProgressMap,
  trail: TrailRoute,
  stopId: string,
  now = new Date().toISOString()
): TrailsProgressMap {
  if (!trail.stops.some((s) => s.id === stopId)) {
    throw new Error('Stop does not belong to this trail.');
  }
  const { map: baseMap, record } = ensureTrailProgress(map, trail, now);
  const nextStops: Record<string, TrailStopProgress> = {
    ...record.stops,
    [stopId]: { status: 'completed', updatedAt: now },
  };
  const nextIndex = firstPendingIndex(trail.stops, nextStops);
  return {
    ...baseMap,
    [trail.id]: {
      ...record,
      stops: nextStops,
      activeStopIndex: nextIndex,
      updatedAt: now,
    },
  };
}

export function skipTrailStop(
  map: TrailsProgressMap,
  trail: TrailRoute,
  stopId: string,
  reason?: string,
  now = new Date().toISOString()
): TrailsProgressMap {
  if (!trail.stops.some((s) => s.id === stopId)) {
    throw new Error('Stop does not belong to this trail.');
  }
  const { map: baseMap, record } = ensureTrailProgress(map, trail, now);
  const trimmedReason = reason?.trim() || undefined;
  const nextStops: Record<string, TrailStopProgress> = {
    ...record.stops,
    [stopId]: {
      status: 'skipped',
      updatedAt: now,
      ...(trimmedReason ? { skipReason: trimmedReason } : {}),
    },
  };
  const nextIndex = firstPendingIndex(trail.stops, nextStops);
  return {
    ...baseMap,
    [trail.id]: {
      ...record,
      stops: nextStops,
      activeStopIndex: nextIndex,
      updatedAt: now,
    },
  };
}

export function resumeSkippedStop(
  map: TrailsProgressMap,
  trail: TrailRoute,
  stopId: string,
  now = new Date().toISOString()
): TrailsProgressMap {
  const stopIndex = trail.stops.findIndex((s) => s.id === stopId);
  if (stopIndex < 0) {
    throw new Error('Stop does not belong to this trail.');
  }
  const { map: baseMap, record } = ensureTrailProgress(map, trail, now);
  const nextStops = { ...record.stops };
  nextStops[stopId] = { status: 'pending', updatedAt: now };
  return {
    ...baseMap,
    [trail.id]: {
      ...record,
      stops: nextStops,
      activeStopIndex: stopIndex,
      updatedAt: now,
    },
  };
}

export function setActiveStopIndex(
  map: TrailsProgressMap,
  trail: TrailRoute,
  index: number,
  now = new Date().toISOString()
): TrailsProgressMap {
  const { map: baseMap, record } = ensureTrailProgress(map, trail, now);
  const clamped = Math.max(0, Math.min(trail.stops.length - 1, Math.trunc(index)));
  return {
    ...baseMap,
    [trail.id]: {
      ...record,
      activeStopIndex: clamped,
      updatedAt: now,
    },
  };
}

export function resetTrailProgress(map: TrailsProgressMap, trailId: string): TrailsProgressMap {
  const next = { ...map };
  delete next[trailId];
  return next;
}

export function computeTrailProgressSummary(
  trail: TrailRoute,
  record: TrailProgressRecord | null | undefined
) {
  const totalStops = trail.stops.length;
  let completedCount = 0;
  let skippedCount = 0;
  const skippedStops: TrailStop[] = [];
  let nextPendingStop: TrailStop | null = null;

  for (const stop of trail.stops) {
    const status = record?.stops[stop.id]?.status ?? 'pending';
    if (status === 'completed') completedCount += 1;
    else if (status === 'skipped') {
      skippedCount += 1;
      skippedStops.push(stop);
    } else if (!nextPendingStop) {
      nextPendingStop = stop;
    }
  }

  const pendingCount = totalStops - completedCount - skippedCount;
  const percentComplete = totalStops > 0 ? Math.round((completedCount / totalStops) * 100) : 0;

  let status: 'not_started' | 'in_progress' | 'has_skipped' | 'completed' = 'not_started';
  if (completedCount === totalStops && totalStops > 0) {
    status = 'completed';
  } else if (completedCount > 0 || skippedCount > 0 || record) {
    status = pendingCount === 0 && skippedCount > 0 ? 'has_skipped' : 'in_progress';
  }

  const canClaimManualStamp = pendingCount === 0 && completedCount > 0;

  return {
    totalStops,
    completedCount,
    skippedCount,
    pendingCount,
    percentComplete,
    status,
    nextPendingStop,
    skippedStops,
    canClaimManualStamp,
  };
}

export function findMostRecentActiveTrail(
  trails: readonly TrailRoute[],
  progressMap: TrailsProgressMap
): { trail: TrailRoute; record: TrailProgressRecord } | null {
  let best: { trail: TrailRoute; record: TrailProgressRecord; ts: number } | null = null;
  for (const trail of trails) {
    const record = progressMap[trail.id];
    if (!record) continue;
    const summary = computeTrailProgressSummary(trail, record);
    if (summary.status === 'completed') continue;
    const ts = Date.parse(record.updatedAt);
    if (!Number.isFinite(ts)) continue;
    if (!best || ts > best.ts) {
      best = { trail, record, ts };
    }
  }
  return best ? { trail: best.trail, record: best.record } : null;
}

/**
 * Records a manual trail stamp on this device/browser only.
 * Never counts toward verified GPS Cultural Passport visits or badges.
 */
export function claimManualTrailStamp(
  map: TrailsProgressMap,
  trail: TrailRoute,
  now = new Date().toISOString()
): TrailsProgressMap {
  const { map: baseMap, record } = ensureTrailProgress(map, trail, now);
  const summary = computeTrailProgressSummary(trail, record);
  if (!summary.canClaimManualStamp) {
    throw new Error('Visit or skip the remaining stops before recording a manual trail stamp.');
  }
  return {
    ...baseMap,
    [trail.id]: {
      ...record,
      manualStamp: {
        stampId: trail.optionalStamp.id,
        title: trail.optionalStamp.title,
        subtitle: trail.optionalStamp.subtitle,
        recordedAt: now,
        method: 'manual',
        countsTowardVerifiedBadges: false,
      },
      updatedAt: now,
    },
  };
}

/**
 * Builds a ManualVisit payload compatible with ManualPassport ONLY when the
 * stop is linked to a canonical catalog UUID place.
 */
export function buildManualPassportCandidate(
  stop: ResolvedTrailStop,
  trail: Pick<TrailRoute, 'state'>
): { id: string; name: string; region: string } | null {
  if (!stop.catalogLinked || !stop.catalogPlace) return null;
  if (!UUID_RE.test(stop.catalogPlace.id)) return null;
  return {
    id: stop.catalogPlace.id,
    name: stop.catalogPlace.name,
    region: stop.catalogPlace.stateName || trail.state,
  };
}

function isValidStopProgress(v: unknown): v is TrailStopProgress {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  if (s.status !== 'pending' && s.status !== 'completed' && s.status !== 'skipped') return false;
  if (typeof s.updatedAt !== 'string' || !Number.isFinite(Date.parse(s.updatedAt))) return false;
  if (s.skipReason !== undefined && typeof s.skipReason !== 'string') return false;
  return true;
}

function isValidManualStamp(v: unknown): v is ManualTrailStampRecord {
  if (!v || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.stampId === 'string' &&
    typeof m.title === 'string' &&
    typeof m.subtitle === 'string' &&
    typeof m.recordedAt === 'string' &&
    Number.isFinite(Date.parse(m.recordedAt)) &&
    m.method === 'manual' &&
    m.countsTowardVerifiedBadges === false
  );
}

export function readTrailsProgress(storage: StorageLike): TrailsProgressMap {
  const raw = storage.getItem(TRAILS_PROGRESS_KEY);
  if (raw === null) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    const out: TrailsProgressMap = {};
    for (const [key, val] of Object.entries(data as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') throw new Error();
      const rec = val as Record<string, unknown>;
      if (
        rec.trailId !== key ||
        typeof rec.activeStopIndex !== 'number' ||
        !Number.isInteger(rec.activeStopIndex) ||
        rec.activeStopIndex < 0 ||
        typeof rec.startedAt !== 'string' ||
        !Number.isFinite(Date.parse(rec.startedAt)) ||
        typeof rec.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(rec.updatedAt)) ||
        !rec.stops ||
        typeof rec.stops !== 'object' ||
        Array.isArray(rec.stops)
      ) {
        throw new Error();
      }
      for (const stopProgress of Object.values(rec.stops as Record<string, unknown>)) {
        if (!isValidStopProgress(stopProgress)) throw new Error();
      }
      if (rec.manualStamp !== null && !isValidManualStamp(rec.manualStamp)) {
        throw new Error();
      }
      out[key] = rec as unknown as TrailProgressRecord;
    }
    return out;
  } catch {
    throw new Error('Your saved trail progress could not be read. Existing data is preserved.');
  }
}

export function writeTrailsProgress(storage: StorageLike, map: TrailsProgressMap): TrailsProgressMap {
  const serialized = JSON.stringify(map);
  readTrailsProgress({ getItem: () => serialized, setItem: () => {} });
  storage.setItem(TRAILS_PROGRESS_KEY, serialized);
  return map;
}

function isoDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildTrailTripDraft(
  trail: TrailRoute,
  existingPrefs: TripPrefs | null = null,
  relaxedPace = false
): TripPrefs {
  const themeInterestMap: Record<TrailTheme, string> = {
    heritage: 'monuments',
    food: 'food',
    cinema: 'museums',
    architecture: 'monuments',
    textile: 'shopping',
    market: 'shopping',
  };
  const mustVisit = trail.stops
    .map((s) => s.name)
    .join(', ')
    .slice(0, 300);

  return {
    destination: `${trail.city}, ${trail.state}`,
    origin: existingPrefs?.origin ?? '',
    startDate: existingPrefs?.startDate || isoDateOffset(7),
    endDate: existingPrefs?.endDate || isoDateOffset(9),
    budget: existingPrefs?.budget ?? 15000,
    currency: 'INR',
    travelers: existingPrefs?.travelers ?? 2,
    pace: relaxedPace ? 'relaxed' : existingPrefs?.pace ?? 'moderate',
    interests: Array.from(new Set([...(existingPrefs?.interests ?? []), themeInterestMap[trail.theme]])),
    stayType: existingPrefs?.stayType ?? 'budget',
    transportMode: existingPrefs?.transportMode ?? 'any',
    constraints: {
      ...(existingPrefs?.constraints ?? {}),
      mustVisit,
      accessibility: existingPrefs?.constraints?.accessibility ?? trail.accessibility.summary.slice(0, 160),
    },
  };
}
