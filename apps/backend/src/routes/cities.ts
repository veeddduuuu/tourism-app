import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { cities, places, states } from '../db/schema';

const router = Router();

const citiesQuerySchema = z.object({
  state: z.string().max(80).optional(),
});

// GET /cities?state= — allowlisted catalog cities with coordinates and how many
// places each has, busiest first. Trip destination pickers use this so plans
// target cities the planner can ground against.
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { state } = citiesQuerySchema.parse(req.query);
    const rows = await db
      .select({
        id: cities.id,
        name: cities.name,
        stateName: states.name,
        lat: cities.lat,
        lng: cities.lng,
        placeCount: sql<number>`count(${places.id})`.mapWith(Number),
      })
      .from(cities)
      .leftJoin(states, eq(cities.stateId, states.id))
      .leftJoin(places, eq(places.cityId, cities.id))
      .where(state ? sql`lower(${states.name}) = lower(${state})` : undefined)
      .groupBy(cities.id, states.name)
      .orderBy(sql`count(${places.id}) desc`, cities.name);
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
