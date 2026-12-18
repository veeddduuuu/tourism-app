import type {
  ResolvedTrailStop,
  TrailDataCompleteness,
  TrailRoute,
  TrailStop,
  TrailStopMissingField,
  TrailTheme,
} from './types';

const THEMES = new Set<TrailTheme>([
  'heritage',
  'food',
  'cinema',
  'architecture',
  'textile',
  'market',
]);

export interface TrailValidationResult {
  valid: boolean;
  reasons: string[];
  trail?: TrailRoute;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoDate(value: unknown): boolean {
  if (!isNonEmptyString(value)) return false;
  return /^\d{4}-\d{2}-\d{2}/.test(value) && Number.isFinite(Date.parse(value));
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

function validateStop(raw: unknown, expectedOrder: number, seenIds: Set<string>): string[] {
  const reasons: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return [`Stop #${expectedOrder} must be an object`];
  }
  const s = raw as Record<string, unknown>;
  if (!isNonEmptyString(s.id)) reasons.push(`Stop #${expectedOrder} missing id`);
  else if (seenIds.has(s.id)) reasons.push(`Duplicate stop id "${s.id}"`);
  else seenIds.add(s.id);

  if (s.order !== expectedOrder) {
    reasons.push(`Stop "${String(s.id ?? expectedOrder)}" order must be ${expectedOrder}`);
  }
  if (!isNonEmptyString(s.name)) reasons.push(`Stop #${expectedOrder} missing name`);
  if (!isNonEmptyString(s.role)) reasons.push(`Stop #${expectedOrder} missing role`);
  if (!isNonEmptyString(s.summary)) reasons.push(`Stop #${expectedOrder} missing summary`);

  const latNull = s.lat === null || s.lat === undefined;
  const lngNull = s.lng === null || s.lng === undefined;
  if (latNull !== lngNull) {
    reasons.push(`Stop "${String(s.id ?? expectedOrder)}" has partial coordinates`);
  } else if (!latNull) {
    if (
      typeof s.lat !== 'number' ||
      !Number.isFinite(s.lat) ||
      Math.abs(s.lat) > 90 ||
      typeof s.lng !== 'number' ||
      !Number.isFinite(s.lng) ||
      Math.abs(s.lng) > 180
    ) {
      reasons.push(`Stop "${String(s.id ?? expectedOrder)}" has invalid coordinates`);
    }
  }

  if (s.visitMinutes !== null && s.visitMinutes !== undefined) {
    if (typeof s.visitMinutes !== 'number' || !Number.isInteger(s.visitMinutes) || s.visitMinutes <= 0) {
      reasons.push(`Stop "${String(s.id ?? expectedOrder)}" has invalid visitMinutes`);
    }
  }
  if (s.travelMinutesFromPrev !== null && s.travelMinutesFromPrev !== undefined) {
    if (
      typeof s.travelMinutesFromPrev !== 'number' ||
      !Number.isInteger(s.travelMinutesFromPrev) ||
      s.travelMinutesFromPrev < 0
    ) {
      reasons.push(`Stop "${String(s.id ?? expectedOrder)}" has invalid travelMinutesFromPrev`);
    }
  }
  if (s.entryFee !== null && s.entryFee !== undefined) {
    if (typeof s.entryFee !== 'number' || !Number.isFinite(s.entryFee) || s.entryFee < 0) {
      reasons.push(`Stop "${String(s.id ?? expectedOrder)}" has invalid entryFee`);
    }
  }

  return reasons;
}

/**
 * Validates that a trail route is publishable and properly sourced.
 * Unsourced routes (`sources.length === 0`) and drafts are rejected.
 */
export function validateTrailRoute(raw: unknown): TrailValidationResult {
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
  if (!THEMES.has(t.theme as TrailTheme)) reasons.push(`Invalid trail theme "${String(t.theme)}"`);
  if (t.status !== 'published') reasons.push('Only published routes may be served');

  if (!Array.isArray(t.sources) || t.sources.length === 0) {
    reasons.push('Route has no sources; publish only sourced routes');
  } else {
    t.sources.forEach((src, index) => {
      if (!src || typeof src !== 'object') {
        reasons.push(`Source #${index + 1} must be an object`);
        return;
      }
      const s = src as Record<string, unknown>;
      if (!isNonEmptyString(s.title)) reasons.push(`Source #${index + 1} missing title`);
      if (!isNonEmptyString(s.publisher)) reasons.push(`Source #${index + 1} missing publisher`);
      if (!isValidHttpUrl(s.url)) reasons.push(`Source #${index + 1} must have a valid http/https url`);
      if (!isValidIsoDate(s.reviewedAt)) reasons.push(`Source #${index + 1} missing valid reviewedAt date`);
    });
  }

  if (!t.accessibility || typeof t.accessibility !== 'object') {
    reasons.push('Missing accessibility summary');
  } else {
    const acc = t.accessibility as Record<string, unknown>;
    if (!isNonEmptyString(acc.summary)) reasons.push('Accessibility summary text required');
  }

  if (!t.optionalStamp || typeof t.optionalStamp !== 'object') {
    reasons.push('Missing optionalStamp metadata');
  } else {
    const stamp = t.optionalStamp as Record<string, unknown>;
    if (stamp.manualOnly !== true) reasons.push('Trail optionalStamp must be manualOnly: true');
    if (!isNonEmptyString(stamp.id) || !isNonEmptyString(stamp.title)) {
      reasons.push('Trail optionalStamp missing id or title');
    }
  }

  if (!Array.isArray(t.stops) || t.stops.length < 2) {
    reasons.push('Trail must include at least 2 ordered stops');
  } else {
    const seenIds = new Set<string>();
    t.stops.forEach((stop, index) => {
      reasons.push(...validateStop(stop, index + 1, seenIds));
    });
  }

  if (reasons.length > 0) {
    return { valid: false, reasons };
  }
  return { valid: true, reasons: [], trail: raw as TrailRoute };
}

export function filterPublishableTrails(rawList: unknown[]): {
  published: TrailRoute[];
  rejected: Array<{ id: string; reasons: string[] }>;
} {
  const published: TrailRoute[] = [];
  const rejected: Array<{ id: string; reasons: string[] }> = [];
  const seenIds = new Set<string>();

  for (const item of rawList) {
    const id =
      item && typeof item === 'object' && isNonEmptyString((item as Record<string, unknown>).id)
        ? String((item as Record<string, unknown>).id)
        : 'unknown';
    const result = validateTrailRoute(item);
    if (!result.valid || !result.trail) {
      rejected.push({ id, reasons: result.reasons });
      continue;
    }
    if (seenIds.has(result.trail.id)) {
      rejected.push({ id: result.trail.id, reasons: [`Duplicate trail id "${result.trail.id}"`] });
      continue;
    }
    seenIds.add(result.trail.id);
    published.push(result.trail);
  }

  return { published, rejected };
}

/**
 * Inspects a trail's stops and metadata for missing coordinates, durations,
 * hours, accessibility notes, and catalog links without inventing defaults.
 */
export function inspectTrailCompleteness(
  trail: Pick<TrailRoute, 'stops' | 'sources' | 'accessibility'>,
  resolvedStops?: ResolvedTrailStop[]
): TrailDataCompleteness {
  const stops: Array<TrailStop | ResolvedTrailStop> = resolvedStops ?? trail.stops;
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
    const hasCoords = stop.lat !== null && stop.lng !== null;
    if (hasCoords) mappedCoordsStops += 1;
    else {
      missingCoordsStops += 1;
      missing.push('coordinates');
    }

    if (stop.visitMinutes === null) {
      missingDurationStops += 1;
      missing.push('visitDuration');
    }
    if (i > 0 && stop.travelMinutesFromPrev === null) {
      if (!missing.includes('travelDuration')) missing.push('travelDuration');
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
    const isCatalogLinked = 'catalogLinked' in stop ? stop.catalogLinked : Boolean(stop.catalogPlaceId);
    if (isCatalogLinked) catalogLinkedStops += 1;
    else missing.push('catalogLink');

    if (missing.length > 0) {
      stopIssues.push({ stopId: stop.id, stopName: stop.name, missing });
    }
  }

  const warnings: string[] = [];
  if (missingCoordsStops > 0) {
    warnings.push(
      `${missingCoordsStops} ${missingCoordsStops === 1 ? 'stop has' : 'stops have'} no verified coordinates and will be omitted from map pins.`
    );
  }
  if (missingDurationStops > 0) {
    warnings.push(
      `${missingDurationStops} ${missingDurationStops === 1 ? 'stop or leg is' : 'stops or legs are'} missing duration estimates.`
    );
  }
  if (missingHoursStops > 0) {
    warnings.push(
      `${missingHoursStops} ${missingHoursStops === 1 ? 'stop is' : 'stops are'} missing opening hours — confirm locally before visiting.`
    );
  }
  if (!trail.accessibility.verified) {
    warnings.push('Accessibility notes are editorial and not yet field-verified.');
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
