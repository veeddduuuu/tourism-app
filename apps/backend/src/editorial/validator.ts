import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { culturalPassages } from '../content/askBharat';
import {
  loadCitiesPack,
  loadFestivalsPack,
  loadFoodsPack,
  loadHistoryPack,
  loadStatesPack,
} from '../ingest/packs';
import {
  EDITORIAL_KINDS,
  EDITORIAL_STATUSES,
  GEOGRAPHIC_SCOPES,
  SEASON_TAGS,
  type CinemaAsset,
  type EditorialEntry,
  type EditorialStatus,
  type EntryValidationResult,
  type PackValidationReport,
  type ValidationIssue,
} from './types';

const httpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => value.startsWith('https://'), {
    message: 'URL must use https://',
  });

const isoDateOrDatetime = z
  .string()
  .trim()
  .min(10)
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Must be a valid ISO date or datetime',
  });

const GENERIC_ALT_TEXT = new Set([
  'image',
  'photo',
  'picture',
  'video',
  'thumbnail',
  'cover',
  'placeholder',
]);

export const citationSchema = z.object({
  title: z.string().trim().min(1),
  publisher: z.string().trim().min(1),
  url: httpsUrlSchema,
  section: z.string().trim().min(1).optional(),
  catalogRef: z
    .object({
      kind: z.enum([
        'place',
        'city',
        'state',
        'food',
        'festival',
        'history',
        'curated_media',
        'ask_bharat',
      ]),
      id: z.string().trim().min(1),
    })
    .optional(),
});

export const rightsSchema = z.object({
  holder: z.string().trim().min(1),
  license: z.string().trim().min(1),
  licenseUrl: httpsUrlSchema,
  sourceUrl: httpsUrlSchema,
  attributionText: z.string().trim().min(1),
  verified: z.boolean(),
});

export const dateValiditySchema = z.object({
  evergreen: z.boolean(),
  eventType: z.enum(['evergreen', 'festival', 'seasonal_event']),
  startsAt: isoDateOrDatetime.optional(),
  endsAt: isoDateOrDatetime.optional(),
});

export const locationSchema = z.object({
  scope: z.enum(GEOGRAPHIC_SCOPES),
  city: z.string().trim().min(1).optional(),
  state: z.string().trim().min(1).optional(),
  placeId: z.string().trim().min(1).optional(),
  placeName: z.string().trim().min(1).optional(),
});

export const mediaSchema = z.object({
  kind: z.enum(['image', 'video']),
  url: httpsUrlSchema.optional(),
  assetPath: z.string().trim().min(1).optional(),
  thumbnailUrl: z.string().trim().min(1).optional(),
  captionsUrl: z.string().trim().min(1).optional(),
  durationS: z.number().int().positive().max(300).optional(),
  transcript: z.string().trim().min(1).optional(),
});

export const fallbackSchema = z.object({
  level: z.enum(['city', 'state', 'india', 'static_text']),
  targetId: z.string().trim().min(1).optional(),
  headline: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  staticAltText: z.string().trim().min(8),
});

export const correctionSchema = z.object({
  version: z.number().int().min(2),
  correctedAt: isoDateOrDatetime,
  reason: z.string().trim().min(4),
  field: z.string().trim().min(1).optional(),
});

export const withdrawalSchema = z.object({
  withdrawnAt: isoDateOrDatetime,
  reason: z.string().trim().min(4),
  replacementId: z.string().trim().min(1).optional(),
});

export const editorialEntrySchema = z.object({
  id: z.string().trim().min(3),
  kind: z.enum(EDITORIAL_KINDS),
  title: z.string().trim().min(3),
  body: z.string().trim().min(10),
  destinationLink: z.string().trim().startsWith('/'),
  location: locationSchema,
  season: z.array(z.enum(SEASON_TAGS)).min(1),
  dateValidity: dateValiditySchema,
  language: z
    .string()
    .trim()
    .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/),
  citations: z.array(citationSchema).min(1),
  reviewDate: isoDateOrDatetime,
  rights: rightsSchema,
  altText: z.string().trim().min(12),
  media: mediaSchema.optional(),
  fallback: fallbackSchema,
  status: z.enum(EDITORIAL_STATUSES),
  version: z.number().int().min(1),
  corrections: z.array(correctionSchema).optional(),
  withdrawn: withdrawalSchema.optional(),
  cinemaRefs: z.array(z.string().trim().min(1)).optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

export const cinemaAssetSchema = z.object({
  id: z.string().trim().min(1),
  place: z.string().trim().min(1),
  state: z.string().trim().min(1),
  assetPath: z.string().trim().min(1),
  author: z.string().trim().min(1),
  license: z.string().trim().min(1),
  licenseUrl: httpsUrlSchema,
  sourceUrl: httpsUrlSchema,
  altText: z.string().trim().min(12),
  relatedHistoryExternalIds: z.array(z.string().trim().min(1)),
  relatedStoryIds: z.array(z.string().trim().min(1)),
  routes: z.array(z.string().trim().startsWith('/')).min(1),
});

export interface CatalogReferenceIndex {
  states: Set<string>;
  citiesByName: Map<string, string>;
  foodIds: Set<string>;
  festivalIds: Set<string>;
  historyIds: Set<string>;
  askBharatIds: Set<string>;
  cinemaIds: Set<string>;
}

function editorialContentDir(): string {
  return path.resolve(__dirname, '../../content/editorial');
}

export function loadEditorialPack(): unknown[] {
  const file = path.join(editorialContentDir(), 'dailyDiscovery.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[];
}

export function loadCinemaAssetsPack(): unknown[] {
  const file = path.join(editorialContentDir(), 'cinemaAssets.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[];
}

export function buildCatalogReferenceIndex(
  cinemaAssets: CinemaAsset[] = []
): CatalogReferenceIndex {
  const states = new Set(loadStatesPack().map((s) => s.name.toLowerCase()));
  const citiesByName = new Map(
    loadCitiesPack().map((c) => [c.name.toLowerCase(), c.state.toLowerCase()])
  );
  const foodIds = new Set(loadFoodsPack().map((f) => f.externalId));
  const festivalIds = new Set(loadFestivalsPack().map((f) => f.externalId));
  const historyIds = new Set(loadHistoryPack().map((h) => h.externalId));
  const askBharatIds = new Set(culturalPassages.map((p) => p.id));
  const cinemaIds = new Set(cinemaAssets.map((c) => c.id));

  return {
    states,
    citiesByName,
    foodIds,
    festivalIds,
    historyIds,
    askBharatIds,
    cinemaIds,
  };
}

function issue(
  entryId: string,
  code: string,
  message: string,
  field?: string,
  severity: 'error' | 'warning' = 'error'
): ValidationIssue {
  return { entryId, code, message, field, severity };
}

function validateCatalogRef(
  entryId: string,
  ref: { kind: string; id: string },
  index: CatalogReferenceIndex
): ValidationIssue | null {
  const idLower = ref.id.toLowerCase();
  if (ref.kind === 'state' && !index.states.has(idLower)) {
    return issue(entryId, 'unknown_catalog_state', `Unknown state catalogRef "${ref.id}"`, 'citations');
  }
  if (ref.kind === 'city' && !index.citiesByName.has(idLower)) {
    return issue(entryId, 'unknown_catalog_city', `Unknown city catalogRef "${ref.id}"`, 'citations');
  }
  if (ref.kind === 'food' && !index.foodIds.has(ref.id)) {
    return issue(entryId, 'unknown_catalog_food', `Unknown food catalogRef "${ref.id}"`, 'citations');
  }
  if (ref.kind === 'festival' && !index.festivalIds.has(ref.id)) {
    return issue(
      entryId,
      'unknown_catalog_festival',
      `Unknown festival catalogRef "${ref.id}"`,
      'citations'
    );
  }
  if (ref.kind === 'history' && !index.historyIds.has(ref.id)) {
    return issue(
      entryId,
      'unknown_catalog_history',
      `Unknown history catalogRef "${ref.id}"`,
      'citations'
    );
  }
  if (ref.kind === 'ask_bharat' && !index.askBharatIds.has(ref.id)) {
    return issue(
      entryId,
      'unknown_ask_bharat_ref',
      `Unknown Ask Bharat catalogRef "${ref.id}"`,
      'citations'
    );
  }
  if (ref.kind === 'curated_media' && !index.cinemaIds.has(ref.id)) {
    return issue(
      entryId,
      'unknown_cinema_ref',
      `Unknown curated_media catalogRef "${ref.id}"`,
      'citations'
    );
  }
  return null;
}

export interface ValidateOptions {
  now?: Date;
  catalogIndex?: CatalogReferenceIndex;
}

export function validateCinemaAsset(
  raw: unknown,
  catalogIndex?: CatalogReferenceIndex
): { asset: CinemaAsset | null; errors: ValidationIssue[] } {
  const rawId =
    raw && typeof raw === 'object' && typeof (raw as { id?: unknown }).id === 'string'
      ? (raw as { id: string }).id
      : 'unknown-cinema-asset';
  const parsed = cinemaAssetSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      asset: null,
      errors: parsed.error.issues.map((zIssue) =>
        issue(
          rawId,
          'invalid_cinema_asset',
          `${zIssue.path.join('.') || 'asset'}: ${zIssue.message}`,
          zIssue.path.join('.')
        )
      ),
    };
  }
  const asset = parsed.data;
  const errors: ValidationIssue[] = [];
  if (GENERIC_ALT_TEXT.has(asset.altText.trim().toLowerCase())) {
    errors.push(issue(asset.id, 'generic_alt_text', 'Cinema asset altText is too generic', 'altText'));
  }
  if (catalogIndex) {
    if (!catalogIndex.states.has(asset.state.toLowerCase())) {
      errors.push(issue(asset.id, 'unknown_state', `Unknown state "${asset.state}"`, 'state'));
    }
    for (const histId of asset.relatedHistoryExternalIds) {
      if (!catalogIndex.historyIds.has(histId)) {
        errors.push(
          issue(
            asset.id,
            'unknown_history_link',
            `Related history "${histId}" not found in catalog`,
            'relatedHistoryExternalIds'
          )
        );
      }
    }
  }
  return { asset: errors.length ? null : asset, errors };
}

export function validateEditorialEntry(
  raw: unknown,
  options: ValidateOptions = {}
): { entry: EditorialEntry | null; result: EntryValidationResult } {
  const nowMs = (options.now ?? new Date()).getTime();
  const rawObj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const fallbackId = typeof rawObj.id === 'string' && rawObj.id.trim() ? rawObj.id.trim() : 'unknown';

  const preErrors: ValidationIssue[] = [];
  if (!rawObj.rights || typeof rawObj.rights !== 'object') {
    preErrors.push(
      issue(fallbackId, 'missing_rights', 'Rights metadata is required for editorial publishing', 'rights')
    );
  }
  if (typeof rawObj.altText !== 'string' || !rawObj.altText.trim()) {
    preErrors.push(
      issue(fallbackId, 'missing_alt_text', 'Accessible altText is required for every editorial item', 'altText')
    );
  }

  const parsed = editorialEntrySchema.safeParse(raw);
  if (!parsed.success) {
    const schemaErrors = parsed.error.issues.map((zIssue) => {
      const field = zIssue.path.join('.') || 'entry';
      const code =
        field.startsWith('rights') && preErrors.length === 0
          ? 'invalid_rights'
          : field === 'altText' && preErrors.length === 0
            ? 'invalid_alt_text'
            : 'schema_validation_failed';
      return issue(fallbackId, code, `${field}: ${zIssue.message}`, field);
    });
    const combined = [...preErrors];
    for (const err of schemaErrors) {
      if (!combined.some((existing) => existing.field === err.field && existing.code === 'missing_rights')) {
        combined.push(err);
      }
    }
    return {
      entry: null,
      result: {
        entryId: fallbackId,
        valid: false,
        publishable: false,
        statusEffective: 'draft',
        errors: combined,
        warnings: [],
      },
    };
  }

  const entry: EditorialEntry = parsed.data;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!entry.rights.verified) {
    errors.push(
      issue(entry.id, 'unverified_rights', 'Rights must be verified before publication', 'rights.verified')
    );
  }

  if (GENERIC_ALT_TEXT.has(entry.altText.trim().toLowerCase())) {
    errors.push(
      issue(entry.id, 'generic_alt_text', 'altText must describe the subject rather than a generic label', 'altText')
    );
  }

  if (entry.location.scope === 'city') {
    if (!entry.location.city || !entry.location.state) {
      errors.push(
        issue(
          entry.id,
          'incomplete_city_scope',
          'City-scoped entries require both location.city and location.state',
          'location'
        )
      );
    } else if (options.catalogIndex) {
      const cityKey = entry.location.city.toLowerCase();
      const expectedState = options.catalogIndex.citiesByName.get(cityKey);
      if (!expectedState) {
        errors.push(
          issue(entry.id, 'unknown_city', `City "${entry.location.city}" is not in catalog`, 'location.city')
        );
      } else if (expectedState !== entry.location.state.toLowerCase()) {
        errors.push(
          issue(
            entry.id,
            'city_state_mismatch',
            `City "${entry.location.city}" does not belong to state "${entry.location.state}"`,
            'location.state'
          )
        );
      }
    }
  } else if (entry.location.scope === 'state') {
    if (!entry.location.state) {
      errors.push(
        issue(entry.id, 'missing_state_scope', 'State-scoped entries require location.state', 'location.state')
      );
    } else if (options.catalogIndex && !options.catalogIndex.states.has(entry.location.state.toLowerCase())) {
      errors.push(
        issue(entry.id, 'unknown_state', `State "${entry.location.state}" is not in catalog`, 'location.state')
      );
    }
    if (entry.location.city) {
      errors.push(
        issue(
          entry.id,
          'state_scope_has_city',
          'State-scoped entries must not masquerade with a city filter',
          'location.city'
        )
      );
    }
  } else {
    if (entry.location.city || entry.location.state) {
      errors.push(
        issue(
          entry.id,
          'india_scope_has_region',
          'All-India entries must omit city and state so geographic fallback remains distinct',
          'location'
        )
      );
    }
  }

  const reviewMs = Date.parse(entry.reviewDate);
  if (reviewMs > nowMs + 86_400_000) {
    errors.push(
      issue(entry.id, 'future_review_date', 'reviewDate cannot be in the future', 'reviewDate')
    );
  }

  const { evergreen, eventType, startsAt, endsAt } = entry.dateValidity;
  let statusEffective: EditorialStatus = entry.status;

  if (!evergreen || eventType !== 'evergreen') {
    if (!startsAt || !endsAt) {
      errors.push(
        issue(
          entry.id,
          'missing_validity_window',
          'Non-evergreen or event promotions require both startsAt and endsAt',
          'dateValidity'
        )
      );
    }
  }

  if (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt)) {
    errors.push(
      issue(entry.id, 'reversed_validity_window', 'dateValidity.endsAt must be on or after startsAt', 'dateValidity')
    );
  }

  if (endsAt && Date.parse(endsAt) < nowMs) {
    statusEffective = 'expired';
    if (entry.status === 'approved' || entry.status === 'corrected') {
      errors.push(
        issue(
          entry.id,
          'expired_event_promotion',
          `Event/seasonal promotion expired at ${endsAt} and cannot remain active`,
          'dateValidity.endsAt'
        )
      );
    }
  }

  if (startsAt && Date.parse(startsAt) > nowMs && (entry.status === 'approved' || entry.status === 'corrected')) {
    warnings.push(
      issue(
        entry.id,
        'scheduled_future_window',
        `Entry starts at ${startsAt} and is not yet active`,
        'dateValidity.startsAt',
        'warning'
      )
    );
  }

  if (entry.kind === 'short_video') {
    if (!entry.media || entry.media.kind !== 'video') {
      errors.push(
        issue(entry.id, 'missing_video_media', 'short_video entries require video media metadata', 'media')
      );
    } else {
      if (!entry.media.url && !entry.media.assetPath) {
        errors.push(
          issue(entry.id, 'missing_video_source', 'short_video requires media.url or media.assetPath', 'media')
        );
      }
      if (!entry.media.thumbnailUrl) {
        errors.push(
          issue(entry.id, 'missing_video_thumbnail', 'short_video requires thumbnailUrl for static fallback', 'media.thumbnailUrl')
        );
      }
      if (!entry.media.captionsUrl && !entry.media.transcript) {
        errors.push(
          issue(
            entry.id,
            'missing_video_captions',
            'short_video requires captionsUrl or transcript for accessibility',
            'media.captionsUrl'
          )
        );
      }
    }
  }

  if (entry.status === 'corrected') {
    if (entry.version < 2 || !entry.corrections?.length) {
      errors.push(
        issue(
          entry.id,
          'missing_correction_log',
          'Corrected entries require version >= 2 and at least one correction log entry',
          'corrections'
        )
      );
    }
  }

  if (entry.status === 'withdrawn') {
    if (!entry.withdrawn) {
      errors.push(
        issue(
          entry.id,
          'missing_withdrawal_record',
          'Withdrawn entries must record withdrawnAt and reason',
          'withdrawn'
        )
      );
    }
  }

  if (options.catalogIndex) {
    for (const citation of entry.citations) {
      if (citation.catalogRef) {
        const refErr = validateCatalogRef(entry.id, citation.catalogRef, options.catalogIndex);
        if (refErr) errors.push(refErr);
      }
    }
    if (entry.cinemaRefs?.length) {
      for (const cinemaId of entry.cinemaRefs) {
        if (!options.catalogIndex.cinemaIds.has(cinemaId)) {
          errors.push(
            issue(
              entry.id,
              'unknown_cinema_material',
              `Referenced cinema asset "${cinemaId}" does not exist in cinemaAssets`,
              'cinemaRefs'
            )
          );
        }
      }
    }
  }

  const valid = errors.length === 0;
  const activeWindow =
    (!startsAt || Date.parse(startsAt) <= nowMs) && (!endsAt || Date.parse(endsAt) >= nowMs);
  const publishable =
    valid &&
    (statusEffective === 'approved' || statusEffective === 'corrected') &&
    activeWindow;

  return {
    entry,
    result: {
      entryId: entry.id,
      valid,
      publishable,
      statusEffective,
      errors,
      warnings,
    },
  };
}

export function validateEditorialPack(
  rawEntries: unknown[],
  rawCinemaAssets: unknown[],
  options: { now?: Date; catalogIndex?: CatalogReferenceIndex } = {}
): PackValidationReport {
  const now = options.now ?? new Date();
  const cinemaErrors: ValidationIssue[] = [];
  const validCinemaAssets: CinemaAsset[] = [];
  const seenCinemaIds = new Set<string>();

  // First pass without cinemaIds so cinema assets can be validated against history.json
  const baseIndex =
    options.catalogIndex ?? buildCatalogReferenceIndex([]);

  for (const rawAsset of rawCinemaAssets) {
    const { asset, errors } = validateCinemaAsset(rawAsset, baseIndex);
    cinemaErrors.push(...errors);
    if (asset) {
      if (seenCinemaIds.has(asset.id)) {
        cinemaErrors.push(
          issue(asset.id, 'duplicate_cinema_id', `Duplicate cinema asset id "${asset.id}"`, 'id')
        );
      } else {
        seenCinemaIds.add(asset.id);
        validCinemaAssets.push(asset);
      }
    }
  }

  const fullIndex: CatalogReferenceIndex = {
    ...baseIndex,
    cinemaIds: new Set([...baseIndex.cinemaIds, ...validCinemaAssets.map((a) => a.id)]),
  };

  const results: EntryValidationResult[] = [];
  const publishableEntries: EditorialEntry[] = [];
  const rejectedEntries: { entry: EditorialEntry; errors: ValidationIssue[] }[] = [];
  const seenEntryIds = new Set<string>();
  let expiredCount = 0;
  let withdrawnCount = 0;
  let draftCount = 0;

  for (const rawEntry of rawEntries) {
    const { entry, result } = validateEditorialEntry(rawEntry, {
      now,
      catalogIndex: fullIndex,
    });

    if (seenEntryIds.has(result.entryId)) {
      result.errors.push(
        issue(result.entryId, 'duplicate_entry_id', `Duplicate editorial entry id "${result.entryId}"`, 'id')
      );
      result.valid = false;
      result.publishable = false;
    }
    seenEntryIds.add(result.entryId);

    if (result.statusEffective === 'expired') expiredCount += 1;
    if (result.statusEffective === 'withdrawn') withdrawnCount += 1;
    if (result.statusEffective === 'draft') draftCount += 1;

    results.push(result);

    if (result.publishable && entry) {
      publishableEntries.push(entry);
    } else if (!result.valid && entry) {
      rejectedEntries.push({ entry, errors: result.errors });
    }
  }

  return {
    evaluatedAt: now.toISOString(),
    totalEntries: rawEntries.length,
    publishableCount: publishableEntries.length,
    rejectedCount: results.filter((r) => !r.valid).length,
    expiredCount,
    withdrawnCount,
    draftCount,
    cinemaAssetCount: validCinemaAssets.length,
    cinemaErrors,
    results,
    publishableEntries,
    rejectedEntries,
  };
}
