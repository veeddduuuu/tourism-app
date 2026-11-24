// Hotel and restaurant listings from external providers.
//
// Provider choice is Gate 4 (access, rights, quotas and attribution must be
// validated first), so no provider ships here. This module is the seam: a
// provider implements `ListingProvider` and registers itself, and the route,
// cache, freshness labels and attribution handling already work around it.

import { createHash } from 'crypto';
import { envNumber } from '../utils/envNumber';
import { osmProvider } from './osmProvider';

export type ListingKind = 'hotel' | 'restaurant';

export interface ListingQuery {
  kind: ListingKind;
  city?: string;
  lat?: number;
  lng?: number;
  radiusKm: number;
  openNow?: boolean;
  minRating?: number;
  maxPriceLevel?: number;
  page: number;
  limit: number;
}

/** Normalised listing; provider ids are kept apart from Aaroh ids. */
export interface Listing {
  /** `${provider}:${externalId}` */
  id: string;
  provider: string;
  externalId: string;
  kind: ListingKind;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  rating: number | null;
  ratingCount: number | null;
  /** 1 (cheap) … 4 (expensive) */
  priceLevel: number | null;
  priceText: string | null;
  /** null when the provider does not report opening state */
  openNow: boolean | null;
  imageUrl: string | null;
  imageCredit: string | null;
  /** Partner booking / details page; the app hands off to it. */
  bookingUrl: string | null;
}

export interface ListingProvider {
  id: string;
  /** Text the app must show next to results (provider terms). */
  attribution: string;
  kinds: ListingKind[];
  search(query: ListingQuery): Promise<Listing[]>;
}

const providers: ListingProvider[] = [];

export function registerListingProvider(provider: ListingProvider): void {
  if (!providers.some((p) => p.id === provider.id)) providers.push(provider);
}

// Default provider: OpenStreetMap unless explicitly disabled via LISTINGS_PROVIDER=none
if (process.env.LISTINGS_PROVIDER !== 'none') {
  registerListingProvider(osmProvider);
}

export function providerFor(kind: ListingKind): ListingProvider | null {
  return providers.find((p) => p.kinds.includes(kind)) ?? null;
}

/** Results younger than this are fresh; older cached results are labelled stale. */
export const LISTINGS_FRESH_S = envNumber('LISTINGS_FRESH_S', 30 * 60, { min: 60, max: 7 * 86400 });
/** How long a cached result may be served (labelled stale) when the provider fails. */
export const LISTINGS_STALE_MAX_S = envNumber('LISTINGS_STALE_MAX_S', 24 * 3600, { min: 60, max: 30 * 86400 });

export function listingCacheKey(providerId: string, q: ListingQuery): string {
  const digest = createHash('sha1').update(JSON.stringify(q)).digest('hex').slice(0, 16);
  return `listings:v1:${providerId}:${q.kind}:${digest}`;
}

export function freshness(fetchedAt: string, now: Date = new Date()) {
  const ageS = Math.max(0, Math.round((now.getTime() - new Date(fetchedAt).getTime()) / 1000));
  return { fetchedAt, ageS, stale: ageS > LISTINGS_FRESH_S };
}
