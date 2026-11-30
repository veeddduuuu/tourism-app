import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, and, inArray, sql, SQL } from 'drizzle-orm';
import { db } from '../db';
import { places, cities, states } from '../db/schema';
import { haversineKm } from '../ingest/geo';
import { placeAttribution } from '../services/attribution';
import { parseQuery } from '../utils/parseQuery';

const router = Router();

const placesQuerySchema = z.object({
  ids: z.string().max(1900).transform(value => value.split(',')).pipe(z.array(z.string().uuid()).min(1).max(50)).optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  category: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().optional(),
});

// GET /places — paginated list with optional state/city/category/search filters
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = parseQuery(placesQuerySchema, req.query);
    const state = parsed.state;
    const city = parsed.city;
    const category = parsed.category;
    const search = parsed.search;
    const page = parsed.page ?? 1;
    const limit = parsed.limit ?? 20;

    const conditions: SQL[] = [];
    if (parsed.ids) conditions.push(inArray(places.id, parsed.ids));

    if (state) {
      conditions.push(eq(states.name, state));
    }

    if (city) {
      conditions.push(sql`lower(${cities.name}) = lower(${city})`);
    }

    if (category) {
      conditions.push(eq(places.category, category));
    }

    if (search) {
      conditions.push(
        sql`to_tsvector('english', ${places.name} || ' ' || COALESCE(${places.historyBrief}, '')) @@ plainto_tsquery('english', ${search})`
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: places.id,
          name: places.name,
          category: places.category,
          lat: places.lat,
          lng: places.lng,
          rating: places.rating,
          entryFee: places.entryFee,
          timings: places.timings,
          historyBrief: places.historyBrief,
          images: places.images,
          wikipediaUrl: places.wikipediaUrl,
          cityId: places.cityId,
          cityName: cities.name,
          stateId: cities.stateId,
          stateName: states.name,
        })
        .from(places)
        .leftJoin(cities, eq(places.cityId, cities.id))
        .leftJoin(states, eq(cities.stateId, states.id))
        .where(whereClause)
        .orderBy(places.name, places.id)
        .limit(limit)
        .offset((page - 1) * limit),

      db
        .select({ count: sql<number>`count(*)`.mapWith(Number) })
        .from(places)
        .leftJoin(cities, eq(places.cityId, cities.id))
        .leftJoin(states, eq(cities.stateId, states.id))
        .where(whereClause),
    ]);

    const total = countRows[0]?.count ?? 0;

    res.json({ data: rows, total, page, limit });
  } catch (err) {
    next(err);
  }
});

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius_km: z.coerce.number().min(0.5).max(100).default(10),
  limit: z.coerce.number().int().min(1).max(30).default(8),
  category: z.string().optional(),
  exclude: z.string().uuid().optional(),
});

/** Catalog places within radiusKm of a point, nearest first (bounding box in SQL, exact distance here). */
async function placesNear(opts: z.infer<typeof nearbyQuerySchema>) {
  const { lat, lng, radius_km: radiusKm, limit } = opts;
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
  const conds: SQL[] = [
    sql`${places.lat} is not null and ${places.lng} is not null`,
    sql`${places.lat}::float8 between ${lat - dLat} and ${lat + dLat}`,
    sql`${places.lng}::float8 between ${lng - dLng} and ${lng + dLng}`,
  ];
  if (opts.category) conds.push(eq(places.category, opts.category));
  if (opts.exclude) conds.push(sql`${places.id} <> ${opts.exclude}`);

  const rows = await db
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      lat: places.lat,
      lng: places.lng,
      rating: places.rating,
      images: places.images,
      cityName: cities.name,
    })
    .from(places)
    .leftJoin(cities, eq(places.cityId, cities.id))
    .where(and(...conds))
    .limit(400);

  return rows
    .map((r) => ({
      ...r,
      distanceKm: Math.round(haversineKm(lat, lng, Number(r.lat), Number(r.lng)) * 10) / 10,
    }))
    .filter((r) => r.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

// GET /places/nearby?lat=&lng=&radius_km=&limit=&category=&exclude= — nearest catalog places
router.get('/nearby', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = nearbyQuerySchema.parse(req.query);
    const data = await placesNear(q);
    res.json({ data, center: { lat: q.lat, lng: q.lng }, radius_km: q.radius_km });
  } catch (err) {
    next(err);
  }
});

// GET /places/:id/nearby — catalog places near this place (needs its coordinates)
router.get('/:id/nearby', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const origin = id.success
      ? await db
          .select({ lat: places.lat, lng: places.lng })
          .from(places)
          .where(eq(places.id, id.data))
          .limit(1)
      : [];
    if (!origin[0]) {
      res.status(404).json({ error: 'Place not found' });
      return;
    }
    if (origin[0].lat == null || origin[0].lng == null) {
      res.json({ data: [], center: null, radius_km: 0 });
      return;
    }
    const q = nearbyQuerySchema.parse({
      ...req.query,
      lat: origin[0].lat,
      lng: origin[0].lng,
      exclude: id.success ? id.data : undefined,
    });
    const data = await placesNear(q);
    res.json({ data, center: { lat: q.lat, lng: q.lng }, radius_km: q.radius_km });
  } catch (err) {
    next(err);
  }
});

// GET /places/:id — single place with city + state
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = z.string().uuid().parse(req.params.id);

    const rows = await db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        lat: places.lat,
        lng: places.lng,
        rating: places.rating,
        entryFee: places.entryFee,
        timings: places.timings,
        historyBrief: places.historyBrief,
        images: places.images,
        wikipediaUrl: places.wikipediaUrl,
        source: places.source,
        updatedAt: places.updatedAt,
        cityId: places.cityId,
        cityName: cities.name,
        stateId: cities.stateId,
        stateName: states.name,
      })
      .from(places)
      .leftJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(eq(places.id, id));

    if (rows.length === 0) {
      res.status(404).json({ error: 'Place not found' });
      return;
    }

    res.json({ ...rows[0], attribution: placeAttribution(rows[0]) });
  } catch (err) {
    next(err);
  }
});

export default router;
