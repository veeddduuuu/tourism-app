import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { cacheGet, cacheSet } from '../db/redis';
import { logUpstreamError } from '../middleware/errorHandler';
import {
  LISTINGS_STALE_MAX_S,
  freshness,
  listingCacheKey,
  providerFor,
  type Listing,
  type ListingKind,
  type ListingQuery,
} from '../services/listings';
import { parseQuery } from '../utils/parseQuery';

const router = Router();

const KINDS: Record<string, ListingKind> = { hotels: 'hotel', restaurants: 'restaurant' };

const querySchema = z
  .object({
    city: z.string().trim().min(1).max(80).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(0.5).max(50).default(5),
    openNow: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    maxPriceLevel: z.coerce.number().int().min(1).max(4).optional(),
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(50).default(20),
  })
  .refine((q) => Boolean(q.city) || (q.lat != null && q.lng != null), {
    message: 'Provide city or lat+lng',
  });

interface CachedListings {
  data: Listing[];
  fetchedAt: string;
}

// GET /listings/hotels | /listings/restaurants
router.get('/:kind', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const kind = KINDS[req.params.kind];
    if (!kind) {
      res.status(404).json({ error: 'Route not found' });
      return;
    }
    const query: ListingQuery = { kind, ...parseQuery(querySchema, req.query) };

    const provider = providerFor(kind);
    if (!provider) {
      res.status(503).json({
        error: kind === 'hotel' ? 'Hotel listings are not available yet' : 'Restaurant listings are not available yet',
        code: 'provider_not_configured',
        detail: 'A listings provider has not been approved yet.',
      });
      return;
    }

    const key = listingCacheKey(provider.id, query);
    const cached = await cacheGet<CachedListings>(key);
    const respond = (payload: CachedListings, fromCache: boolean) =>
      res.json({
        data: payload.data,
        provider: provider.id,
        attribution: provider.attribution,
        cached: fromCache,
        ...freshness(payload.fetchedAt),
      });

    if (cached && !freshness(cached.fetchedAt).stale) {
      respond(cached, true);
      return;
    }

    try {
      const fresh: CachedListings = { data: await provider.search(query), fetchedAt: new Date().toISOString() };
      await cacheSet(key, fresh, LISTINGS_STALE_MAX_S);
      respond(fresh, false);
    } catch (err) {
      logUpstreamError(req, `listings/${provider.id}`, err);
      // Older results beat an empty screen, as long as they are labelled stale.
      if (cached) {
        respond(cached, true);
        return;
      }
      res.status(502).json({ error: 'Listings provider is unavailable, please retry', code: 'upstream_error' });
    }
  } catch (err) {
    next(err);
  }
});

export default router;
