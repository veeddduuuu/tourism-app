/**
 * Domain contracts for D16 · Daily discovery and editorial publishing.
 * Kept isolated under src/editorial until an integrator wires shared routes/exports.
 */

export const EDITORIAL_KINDS = [
  'story',
  'quote',
  'question',
  'tip',
  'short_video',
  'cover',
] as const;

export type EditorialKind = (typeof EDITORIAL_KINDS)[number];

export const GEOGRAPHIC_SCOPES = ['city', 'state', 'india'] as const;
export type GeographicScope = (typeof GEOGRAPHIC_SCOPES)[number];

export const SEASON_TAGS = [
  'all',
  'winter',
  'summer',
  'monsoon',
  'post_monsoon',
  'spring',
] as const;

export type SeasonTag = (typeof SEASON_TAGS)[number];

export const EDITORIAL_STATUSES = [
  'draft',
  'approved',
  'corrected',
  'expired',
  'withdrawn',
] as const;

export type EditorialStatus = (typeof EDITORIAL_STATUSES)[number];

export type CatalogRefKind =
  | 'place'
  | 'city'
  | 'state'
  | 'food'
  | 'festival'
  | 'history'
  | 'curated_media'
  | 'ask_bharat';

export interface EditorialCitation {
  title: string;
  publisher: string;
  url: string;
  section?: string;
  catalogRef?: {
    kind: CatalogRefKind;
    id: string;
  };
}

export interface EditorialRights {
  holder: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  attributionText: string;
  verified: boolean;
}

export interface EditorialDateValidity {
  evergreen: boolean;
  eventType: 'evergreen' | 'festival' | 'seasonal_event';
  startsAt?: string;
  endsAt?: string;
}

export interface EditorialLocation {
  scope: GeographicScope;
  city?: string;
  state?: string;
  placeId?: string;
  placeName?: string;
}

export interface EditorialMedia {
  kind: 'image' | 'video';
  url?: string;
  assetPath?: string;
  thumbnailUrl?: string;
  captionsUrl?: string;
  durationS?: number;
  transcript?: string;
}

export interface EditorialFallback {
  level: 'city' | 'state' | 'india' | 'static_text';
  targetId?: string;
  headline: string;
  summary: string;
  staticAltText: string;
}

export interface EditorialCorrection {
  version: number;
  correctedAt: string;
  reason: string;
  field?: string;
}

export interface EditorialWithdrawal {
  withdrawnAt: string;
  reason: string;
  replacementId?: string;
}

export interface EditorialEntry {
  id: string;
  kind: EditorialKind;
  title: string;
  body: string;
  destinationLink: string;
  location: EditorialLocation;
  season: SeasonTag[];
  dateValidity: EditorialDateValidity;
  language: string;
  citations: EditorialCitation[];
  reviewDate: string;
  rights: EditorialRights;
  altText: string;
  media?: EditorialMedia;
  fallback: EditorialFallback;
  status: EditorialStatus;
  version: number;
  corrections?: EditorialCorrection[];
  withdrawn?: EditorialWithdrawal;
  cinemaRefs?: string[];
  tags?: string[];
}

export interface CinemaAsset {
  id: string;
  place: string;
  state: string;
  assetPath: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  altText: string;
  relatedHistoryExternalIds: string[];
  relatedStoryIds: string[];
  routes: string[];
}

export interface ValidationIssue {
  entryId: string;
  code: string;
  message: string;
  field?: string;
  severity: 'error' | 'warning';
}

export interface EntryValidationResult {
  entryId: string;
  valid: boolean;
  publishable: boolean;
  statusEffective: EditorialStatus;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface PackValidationReport {
  evaluatedAt: string;
  totalEntries: number;
  publishableCount: number;
  rejectedCount: number;
  expiredCount: number;
  withdrawnCount: number;
  draftCount: number;
  cinemaAssetCount: number;
  cinemaErrors: ValidationIssue[];
  results: EntryValidationResult[];
  publishableEntries: EditorialEntry[];
  rejectedEntries: { entry: EditorialEntry; errors: ValidationIssue[] }[];
}

export type FallbackReason =
  | 'none'
  | 'city_to_state'
  | 'state_to_india'
  | 'city_to_india';

export interface FeedCandidate {
  kind: EditorialKind;
  sourceId: string;
  title: string;
  body: string;
  destinationLink: string;
  geographicScope: {
    scope: GeographicScope;
    city: string | null;
    state: string | null;
    fallbackUsed: FallbackReason;
    scopeNotice: string | null;
  };
  media: (EditorialMedia & { altText: string }) | null;
  credit: {
    holder: string;
    license: string;
    licenseUrl: string;
    sourceUrl: string;
    attributionText: string;
  };
  source: {
    recordType: 'reviewed_editorial';
    reviewDate: string;
    version: number;
    citations: EditorialCitation[];
  };
  validityWindow: EditorialDateValidity;
  explanation: string;
  availableActions: ('open' | 'save' | 'credits' | 'fallback' | 'cinema')[];
  fallback: EditorialFallback;
  language: string;
  season: SeasonTag[];
  cinemaMaterial: CinemaAsset[];
}
