import { createHash } from 'node:crypto';
import type {
  CinemaAsset,
  EditorialEntry,
  EditorialKind,
  FallbackReason,
  FeedCandidate,
  SeasonTag,
} from './types';
import {
  buildCatalogReferenceIndex,
  validateCinemaAsset,
  validateEditorialEntry,
  type CatalogReferenceIndex,
} from './validator';

export interface PublishContext {
  city?: string;
  state?: string;
  date?: Date;
  season?: SeasonTag;
  kind?: EditorialKind;
  language?: string;
  limit?: number;
  quietDay?: boolean;
  fillToLimit?: boolean;
  withdrawnIds?: Set<string> | string[];
  catalogIndex?: CatalogReferenceIndex;
}

export interface PublishResult {
  dateKey: string;
  season: SeasonTag;
  requested: {
    city: string | null;
    state: string | null;
    quietDay: boolean;
  };
  resolvedState: string | null;
  fallbackUsed: FallbackReason;
  scopeNotice: string | null;
  items: FeedCandidate[];
}

export function localDateKey(date: Date = new Date(), timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function indianSeasonForDate(date: Date = new Date(), timeZone = 'Asia/Kolkata'): SeasonTag {
  const monthStr = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'numeric',
  }).format(date);
  const month = Number(monthStr);
  if (month === 12 || month <= 2) return 'winter';
  if (month >= 3 && month <= 5) return 'summer';
  if (month >= 6 && month <= 9) return 'monsoon';
  return 'post_monsoon';
}

export function applyCorrection(
  entry: EditorialEntry,
  patch: Partial<Pick<EditorialEntry, 'title' | 'body' | 'destinationLink' | 'altText' | 'season' | 'citations' | 'rights' | 'fallback'>>,
  reason: string,
  correctedAt: string,
  field?: string
): EditorialEntry {
  const nextVersion = entry.version + 1;
  const updated: EditorialEntry = {
    ...entry,
    ...patch,
    status: 'corrected',
    version: nextVersion,
    reviewDate: correctedAt.slice(0, 10),
    corrections: [
      ...(entry.corrections ?? []),
      {
        version: nextVersion,
        correctedAt,
        reason,
        ...(field ? { field } : {}),
      },
    ],
  };
  return updated;
}

export function withdrawEntry(
  entry: EditorialEntry,
  reason: string,
  withdrawnAt: string,
  replacementId?: string
): EditorialEntry {
  return {
    ...entry,
    status: 'withdrawn',
    withdrawn: {
      withdrawnAt,
      reason,
      ...(replacementId ? { replacementId } : {}),
    },
  };
}

export function expireStaleEntries(
  entries: EditorialEntry[],
  now: Date = new Date()
): EditorialEntry[] {
  const nowMs = now.getTime();
  return entries.map((entry) => {
    if (
      entry.status !== 'withdrawn' &&
      entry.dateValidity.endsAt &&
      Date.parse(entry.dateValidity.endsAt) < nowMs
    ) {
      return { ...entry, status: 'expired' };
    }
    return entry;
  });
}

export function resolveCinemaMaterial(
  entry: EditorialEntry,
  cinemaAssets: CinemaAsset[]
): CinemaAsset[] {
  const byId = new Map(cinemaAssets.map((asset) => [asset.id, asset]));
  const selected = new Map<string, CinemaAsset>();

  for (const refId of entry.cinemaRefs ?? []) {
    const found = byId.get(refId);
    if (found) selected.set(found.id, found);
  }

  for (const asset of cinemaAssets) {
    if (asset.relatedStoryIds.includes(entry.id)) {
      selected.set(asset.id, asset);
    } else if (entry.location.placeId && asset.id === entry.location.placeId) {
      selected.set(asset.id, asset);
    }
  }

  return [...selected.values()];
}

export function validateAndFilterCinemaAssets(
  rawAssets: unknown[],
  catalogIndex?: CatalogReferenceIndex
): CinemaAsset[] {
  const assets: CinemaAsset[] = [];
  for (const raw of rawAssets) {
    const { asset } = validateCinemaAsset(raw, catalogIndex);
    if (asset) assets.push(asset);
  }
  return assets;
}

function dailyHash(dateKey: string, scopeKey: string, id: string): string {
  return createHash('sha256').update(`${dateKey}:${scopeKey}:${id}`).digest('hex');
}

function seasonPriority(entry: EditorialEntry, season: SeasonTag, quietDay: boolean): number {
  let score = 0;
  if (entry.season.includes(season)) score += 2;
  else if (entry.season.includes('all')) score += 1;

  if (quietDay && entry.dateValidity.evergreen) score += 3;
  if (!quietDay && !entry.dateValidity.evergreen) score += 1;
  return score;
}

/**
 * Deterministic daily ordering: stable for a given (dateKey, scopeKey, season, quietDay),
 * rotates across calendar days, and avoids three consecutive identical kinds when variety exists.
 */
export function rotateDailyEditorial(
  entries: EditorialEntry[],
  opts: {
    dateKey: string;
    scopeKey: string;
    season: SeasonTag;
    quietDay?: boolean;
  }
): EditorialEntry[] {
  const quietDay = Boolean(opts.quietDay);
  const scored = [...entries].sort((a, b) => {
    const prioDiff = seasonPriority(b, opts.season, quietDay) - seasonPriority(a, opts.season, quietDay);
    if (prioDiff !== 0) return prioDiff;
    const hashA = dailyHash(opts.dateKey, opts.scopeKey, a.id);
    const hashB = dailyHash(opts.dateKey, opts.scopeKey, b.id);
    return hashA.localeCompare(hashB);
  });

  // Light format-diversity pass: avoid 3 consecutive items of the same kind when another kind is waiting.
  const arranged: EditorialEntry[] = [];
  const remaining = [...scored];
  while (remaining.length > 0) {
    const len = arranged.length;
    const lastTwoSame =
      len >= 2 && arranged[len - 1].kind === arranged[len - 2].kind
        ? arranged[len - 1].kind
        : null;
    const idx =
      lastTwoSame != null
        ? remaining.findIndex((item) => item.kind !== lastTwoSame)
        : 0;
    const pickIdx = idx >= 0 ? idx : 0;
    arranged.push(remaining.splice(pickIdx, 1)[0]);
  }
  return arranged;
}

function buildScopeNotice(
  fallbackUsed: FallbackReason,
  requestedCity: string | null,
  resolvedState: string | null
): string | null {
  if (fallbackUsed === 'city_to_state' && requestedCity && resolvedState) {
    return `No active city-specific editorial items for ${requestedCity}; showing ${resolvedState} regional discovery.`;
  }
  if (fallbackUsed === 'city_to_india' && requestedCity) {
    return `No active regional editorial items for ${requestedCity}; showing all-India evergreen discovery.`;
  }
  if (fallbackUsed === 'state_to_india' && resolvedState) {
    return `No active state-specific editorial items for ${resolvedState}; showing all-India evergreen discovery.`;
  }
  return null;
}

export function toFeedCandidate(
  entry: EditorialEntry,
  cinemaAssets: CinemaAsset[],
  fallbackMeta: { fallbackUsed: FallbackReason; scopeNotice: string | null }
): FeedCandidate {
  const relatedCinema = resolveCinemaMaterial(entry, cinemaAssets);
  const actions: FeedCandidate['availableActions'] = ['open', 'save', 'credits'];
  if (relatedCinema.length > 0) actions.push('cinema');
  if (fallbackMeta.fallbackUsed !== 'none') actions.push('fallback');

  const explanationParts = [
    entry.dateValidity.evergreen ? 'Evergreen verified editorial' : 'Seasonal/event editorial',
    `reviewed ${entry.reviewDate}`,
    entry.location.city
      ? `scoped to ${entry.location.city}, ${entry.location.state}`
      : entry.location.state
        ? `scoped to ${entry.location.state}`
        : 'scoped to All India',
  ];
  if (fallbackMeta.fallbackUsed !== 'none') {
    explanationParts.push(`fallback: ${fallbackMeta.fallbackUsed.replace(/_/g, ' ')}`);
  }

  return {
    kind: entry.kind,
    sourceId: entry.id,
    title: entry.title,
    body: entry.body,
    destinationLink: entry.destinationLink,
    geographicScope: {
      scope: entry.location.scope,
      city: entry.location.city ?? null,
      state: entry.location.state ?? null,
      fallbackUsed: fallbackMeta.fallbackUsed,
      scopeNotice: fallbackMeta.scopeNotice,
    },
    media: entry.media ? { ...entry.media, altText: entry.altText } : null,
    credit: {
      holder: entry.rights.holder,
      license: entry.rights.license,
      licenseUrl: entry.rights.licenseUrl,
      sourceUrl: entry.rights.sourceUrl,
      attributionText: entry.rights.attributionText,
    },
    source: {
      recordType: 'reviewed_editorial',
      reviewDate: entry.reviewDate,
      version: entry.version,
      citations: entry.citations,
    },
    validityWindow: entry.dateValidity,
    explanation: explanationParts.join(' · '),
    availableActions: actions,
    fallback: entry.fallback,
    language: entry.language,
    season: entry.season,
    cinemaMaterial: relatedCinema,
  };
}

export function selectDailyEditorial(
  rawEntries: unknown[],
  rawCinemaAssets: unknown[],
  context: PublishContext = {}
): PublishResult {
  const now = context.date ?? new Date();
  const dateKey = localDateKey(now);
  const season = context.season ?? indianSeasonForDate(now);
  const quietDay = Boolean(context.quietDay);
  const limit = context.limit ?? 6;
  const fillToLimit = context.fillToLimit ?? true;
  const withdrawnSet = new Set(context.withdrawnIds ?? []);

  const validCinemaAssets = validateAndFilterCinemaAssets(rawCinemaAssets, context.catalogIndex);
  const catalogIndex =
    context.catalogIndex ?? buildCatalogReferenceIndex(validCinemaAssets);

  // Re-validate cinema assets with full catalogIndex if caller omitted catalogIndex
  const cinemaAssets = context.catalogIndex
    ? validCinemaAssets
    : validateAndFilterCinemaAssets(rawCinemaAssets, catalogIndex);

  const eligible: EditorialEntry[] = [];
  for (const raw of rawEntries) {
    const { entry, result } = validateEditorialEntry(raw, { now, catalogIndex });
    if (!entry || !result.publishable) continue;
    if (withdrawnSet.has(entry.id)) continue;
    if (context.kind && entry.kind !== context.kind) continue;
    if (context.language && entry.language !== context.language) continue;
    if (quietDay && !entry.dateValidity.evergreen) continue;
    eligible.push(entry);
  }

  const requestedCity = context.city?.trim() || null;
  let resolvedState = context.state?.trim() || null;
  if (requestedCity && !resolvedState) {
    const stateLower = catalogIndex.citiesByName.get(requestedCity.toLowerCase());
    if (stateLower) {
      resolvedState =
        eligible.find((e) => e.location.state?.toLowerCase() === stateLower)?.location.state ??
        stateLower.replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  const cityPool = requestedCity
    ? eligible.filter(
        (e) =>
          e.location.scope === 'city' &&
          e.location.city?.toLowerCase() === requestedCity.toLowerCase()
      )
    : [];

  const statePool = resolvedState
    ? eligible.filter(
        (e) =>
          e.location.scope === 'state' &&
          e.location.state?.toLowerCase() === resolvedState.toLowerCase()
      )
    : [];

  // When a state (with no city) is queried, also allow city-scoped entries inside that state after state-wide entries.
  const stateCityPool =
    !requestedCity && resolvedState
      ? eligible.filter(
          (e) =>
            e.location.scope === 'city' &&
            e.location.state?.toLowerCase() === resolvedState.toLowerCase()
        )
      : [];

  const indiaPool = eligible.filter((e) => e.location.scope === 'india');

  const scopeKey = requestedCity
    ? `city:${requestedCity.toLowerCase()}`
    : resolvedState
      ? `state:${resolvedState.toLowerCase()}`
      : 'india';

  const selected: { entry: EditorialEntry; fallbackUsed: FallbackReason }[] = [];
  const seenIds = new Set<string>();
  const pushUnique = (list: EditorialEntry[], fallbackUsed: FallbackReason) => {
    const rotated = rotateDailyEditorial(list, { dateKey, scopeKey, season, quietDay });
    for (const item of rotated) {
      if (selected.length >= limit) break;
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      selected.push({ entry: item, fallbackUsed });
    }
  };

  let primaryFallback: FallbackReason = 'none';

  if (requestedCity) {
    if (cityPool.length > 0) {
      pushUnique(cityPool, 'none');
      if (fillToLimit && selected.length < limit) {
        pushUnique(statePool, 'city_to_state');
        pushUnique(indiaPool, 'city_to_india');
      }
    } else if (statePool.length > 0) {
      primaryFallback = 'city_to_state';
      pushUnique(statePool, 'city_to_state');
      if (fillToLimit && selected.length < limit) {
        pushUnique(indiaPool, 'city_to_india');
      }
    } else {
      primaryFallback = 'city_to_india';
      pushUnique(indiaPool, 'city_to_india');
    }
  } else if (resolvedState) {
    const combinedState = [...statePool, ...stateCityPool];
    if (combinedState.length > 0) {
      pushUnique(combinedState, 'none');
      if (fillToLimit && selected.length < limit) {
        pushUnique(indiaPool, 'state_to_india');
      }
    } else {
      primaryFallback = 'state_to_india';
      pushUnique(indiaPool, 'state_to_india');
    }
  } else {
    pushUnique(eligible, 'none');
  }

  const scopeNotice = buildScopeNotice(primaryFallback, requestedCity, resolvedState);
  const items = selected.map(({ entry, fallbackUsed }) =>
    toFeedCandidate(entry, cinemaAssets, {
      fallbackUsed,
      scopeNotice: buildScopeNotice(fallbackUsed, requestedCity, resolvedState),
    })
  );

  return {
    dateKey,
    season,
    requested: {
      city: requestedCity,
      state: context.state?.trim() || null,
      quietDay,
    },
    resolvedState,
    fallbackUsed: primaryFallback,
    scopeNotice,
    items,
  };
}
