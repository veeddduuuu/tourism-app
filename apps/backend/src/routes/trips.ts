// trips router: saving trips and packing lists. Every route is owner-only.
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { aiTrips } from '../db/schema';
import { getAuthUserId, requireAuth } from '../middleware/auth';
import { logUpstreamError } from '../middleware/errorHandler';
import { findTripForUser } from '../services/tripStore';
import { generatePackingList, PotliGenerationError } from '../services/potli';

const router = Router();

router.use(requireAuth);

const saveTripSchema = z.object({
  budget: z.number().int().nonnegative().max(100_000_000).optional(),
  duration: z.number().int().min(1).max(60).optional(),
  preferences: z.record(z.unknown()).optional(),
  itinerary: z.record(z.unknown()),
});

// POST /trips — save an itinerary for the signed-in user
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = saveTripSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trip', code: 'validation_error', detail: parsed.error.flatten() });
      return;
    }
    const { budget, duration, preferences, itinerary } = parsed.data;

    const [saved] = await db
      .insert(aiTrips)
      .values({
        userId: getAuthUserId(req),
        budget,
        duration,
        preferences,
        generatedItinerary: itinerary,
      })
      .returning();

    res.status(201).json({ data: saved });
  } catch (err) {
    next(err);
  }
});

// GET /trips/:id — a saved trip (by row id or planner trip_id)
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await findTripForUser(req.params.id, getAuthUserId(req));
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    res.json({ data: trip });
  } catch (err) {
    next(err);
  }
});

// GET /trips/:id/packing-list — the cached list, 404 until generated
router.get('/:id/packing-list', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await findTripForUser(req.params.id, getAuthUserId(req));
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (!trip.packingList) {
      res.status(404).json({ error: 'Packing list not generated yet', code: 'not_generated' });
      return;
    }
    res.json({ data: { ...(trip.packingList as object), cached: true } });
  } catch (err) {
    next(err);
  }
});

// POST /trips/:id/packing-list — generate (or return the cached) packing list
router.post('/:id/packing-list', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trip = await findTripForUser(req.params.id, getAuthUserId(req));
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }

    if (!trip.generatedItinerary) {
      res.status(422).json({ error: 'Trip has no itinerary yet', code: 'no_itinerary' });
      return;
    }

    if (trip.packingList) {
      res.json({ data: { ...(trip.packingList as object), cached: true } });
      return;
    }

    const inputHash = `${trip.id}-${trip.duration}-${JSON.stringify(trip.preferences ?? null)}`;
    const packingList = await generatePackingList(trip, inputHash);

    await db
      .update(aiTrips)
      .set({
        packingList,
        packingListHash: inputHash,
        packingListGeneratedAt: new Date(),
      })
      .where(eq(aiTrips.id, trip.id));

    res.json({ data: packingList });
  } catch (err) {
    if (err instanceof PotliGenerationError) {
      logUpstreamError(req, 'trips/packing-list', err);
      res.status(502).json({ error: 'Packing list generation failed', code: 'upstream_error' });
      return;
    }
    next(err);
  }
});

export default router;
