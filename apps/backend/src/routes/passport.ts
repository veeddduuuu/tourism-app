import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { cities, passportVisits, places, states, userBadges } from '../db/schema';
import { getAuthUserId, requireAuth } from '../middleware/auth';
import { passportLimiter } from '../middleware/rateLimit';
import { haversineKm } from '../ingest/geo';
import {
  DEFAULT_POLICY,
  PASSPORT_RULE_VERSION,
  badgeProgress,
  evaluateGpsCheckIn,
  isDuplicateVisit,
  weeklyChallenge,
  type VerifiedVisit,
} from '../services/passport';
import { parseQuery } from '../utils/parseQuery';

const router = Router();

router.use(requireAuth);

const checkInSchema = z.object({
  placeId: z.string().uuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0).max(100_000),
});

const visitsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
});

async function verifiedVisits(userId: string): Promise<VerifiedVisit[]> {
  const rows = await db
    .select({
      placeId: passportVisits.placeId,
      category: places.category,
      stateName: states.name,
      visitedAt: passportVisits.visitedAt,
    })
    .from(passportVisits)
    .innerJoin(places, eq(passportVisits.placeId, places.id))
    .leftJoin(cities, eq(places.cityId, cities.id))
    .leftJoin(states, eq(cities.stateId, states.id))
    .where(and(eq(passportVisits.userId, userId), eq(passportVisits.status, 'verified')));
  return rows;
}

/** Awards newly eligible badges (idempotent) and returns the passport view. */
async function passportSummary(userId: string, awardNew: boolean) {
  const visits = await verifiedVisits(userId);
  const progress = badgeProgress(visits);

  let newlyAwarded: string[] = [];
  const eligible = progress.filter((b) => b.eligible);
  if (awardNew && eligible.length) {
    const inserted = await db
      .insert(userBadges)
      .values(eligible.map((b) => ({ userId, badgeId: b.id, ruleVersion: PASSPORT_RULE_VERSION })))
      .onConflictDoNothing({ target: [userBadges.userId, userBadges.badgeId] })
      .returning({ badgeId: userBadges.badgeId });
    newlyAwarded = inserted.map((r) => r.badgeId);
  }

  const awards = await db
    .select({ badgeId: userBadges.badgeId, awardedAt: userBadges.awardedAt })
    .from(userBadges)
    .where(eq(userBadges.userId, userId));
  const awardedAt = new Map(awards.map((a) => [a.badgeId, a.awardedAt]));

  return {
    newlyAwarded,
    passport: {
      placesVisited: new Set(visits.map((v) => v.placeId)).size,
      verifiedVisits: visits.length,
      badges: progress.map(({ eligible: _eligible, ...b }) => ({
        ...b,
        earned: awardedAt.has(b.id),
        awardedAt: awardedAt.get(b.id) ?? null,
      })),
      challenge: weeklyChallenge(visits, new Date()),
      policy: {
        version: PASSPORT_RULE_VERSION,
        provisional: true,
        method: 'gps',
        radiusM: DEFAULT_POLICY.radiusM,
        maxAccuracyM: DEFAULT_POLICY.maxAccuracyM,
        repeatWindowH: DEFAULT_POLICY.repeatWindowH,
      },
    },
  };
}

// GET /passport — badges, progress, weekly challenge and the active policy
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { passport } = await passportSummary(getAuthUserId(req)!, false);
    res.json(passport);
  } catch (err) {
    next(err);
  }
});

// GET /passport/visits — the caller's check-ins, newest first
router.get('/visits', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getAuthUserId(req)!;
    const { page, limit } = parseQuery(visitsQuerySchema, req.query);
    const where = eq(passportVisits.userId, userId);
    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: passportVisits.id,
          placeId: passportVisits.placeId,
          placeName: places.name,
          status: passportVisits.status,
          rejectReason: passportVisits.rejectReason,
          distanceM: passportVisits.distanceM,
          visitedAt: passportVisits.visitedAt,
        })
        .from(passportVisits)
        .innerJoin(places, eq(passportVisits.placeId, places.id))
        .where(where)
        .orderBy(desc(passportVisits.visitedAt))
        .limit(limit)
        .offset((page - 1) * limit),
      db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(passportVisits).where(where),
    ]);
    res.json({ data: rows, total: countRows[0]?.count ?? 0, page, limit });
  } catch (err) {
    next(err);
  }
});

// POST /passport/visits — GPS check-in. The server measures the distance to
// the catalog coordinates; the client never decides whether a visit counts.
router.post('/visits', passportLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = getAuthUserId(req)!;
    const body = checkInSchema.parse(req.body);

    const [place] = await db
      .select({ id: places.id, name: places.name, lat: places.lat, lng: places.lng })
      .from(places)
      .where(eq(places.id, body.placeId))
      .limit(1);
    if (!place) {
      res.status(404).json({ error: 'Place not found' });
      return;
    }
    if (place.lat == null || place.lng == null) {
      res.status(422).json({ error: 'This place has no map location yet', code: 'place_has_no_location' });
      return;
    }

    const distanceM = haversineKm(body.lat, body.lng, Number(place.lat), Number(place.lng)) * 1000;
    const decision = evaluateGpsCheckIn({ distanceM, accuracyM: body.accuracyM });

    if (decision.status === 'verified') {
      const [last] = await db
        .select()
        .from(passportVisits)
        .where(
          and(
            eq(passportVisits.userId, userId),
            eq(passportVisits.placeId, place.id),
            eq(passportVisits.status, 'verified')
          )
        )
        .orderBy(desc(passportVisits.visitedAt))
        .limit(1);
      if (last && isDuplicateVisit(last.visitedAt, new Date())) {
        const { passport } = await passportSummary(userId, false);
        res.json({ visit: last, duplicate: true, newlyAwarded: [], passport });
        return;
      }
    }

    const [visit] = await db
      .insert(passportVisits)
      .values({
        userId,
        placeId: place.id,
        method: 'gps',
        status: decision.status,
        rejectReason: decision.status === 'rejected' ? decision.reason : null,
        distanceM: decision.distanceM,
        accuracyM: Math.round(body.accuracyM),
        ruleVersion: PASSPORT_RULE_VERSION,
      })
      .returning();

    const { passport, newlyAwarded } = await passportSummary(userId, decision.status === 'verified');
    res.status(decision.status === 'verified' ? 201 : 200).json({
      visit,
      duplicate: false,
      newlyAwarded,
      passport,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
