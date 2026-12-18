import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { cities, places, states } from '../db/schema';
import { parseQuery } from '../utils/parseQuery';
import { findTrailById, listTrails, resolveTrailWithCatalog } from './service';
import type { CatalogPlaceSummary, TrailTheme } from './types';

const router = Router();

const listQuerySchema = z.object({
  theme: z
    .enum(['heritage', 'food', 'cinema', 'architecture', 'textile', 'market'])
    .optional(),
  city: z.string().trim().min(1).max(80).optional(),
  state: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().min(1).max(120).optional(),
});

async function loadCityCatalogPlaces(cityName: string): Promise<CatalogPlaceSummary[] | null> {
  try {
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
        cityName: cities.name,
        stateName: states.name,
      })
      .from(places)
      .leftJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(sql`lower(${cities.name}) = lower(${cityName})`)
      .limit(60);

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      lat: row.lat != null ? Number(row.lat) : null,
      lng: row.lng != null ? Number(row.lng) : null,
      rating: row.rating != null ? Number(row.rating) : null,
      entryFee: row.entryFee,
      timings: row.timings,
      historyBrief: row.historyBrief,
      images: Array.isArray(row.images) ? (row.images as string[]) : [],
      wikipediaUrl: row.wikipediaUrl,
      cityName: row.cityName,
      stateName: row.stateName,
    }));
  } catch {
    return null;
  }
}

router.get('/', (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = parseQuery(listQuerySchema, req.query);
    const data = listTrails({
      theme: query.theme as TrailTheme | undefined,
      city: query.city,
      state: query.state,
      search: query.search,
    });
    res.json({ data, total: data.length });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trail = findTrailById(req.params.id);
    if (!trail) {
      res.status(404).json({ error: 'Trail not found', code: 'trail_not_found' });
      return;
    }
    const catalogPlaces = await loadCityCatalogPlaces(trail.city);
    res.json(resolveTrailWithCatalog(trail, catalogPlaces));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/completeness', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const trail = findTrailById(req.params.id);
    if (!trail) {
      res.status(404).json({ error: 'Trail not found', code: 'trail_not_found' });
      return;
    }
    const catalogPlaces = await loadCityCatalogPlaces(trail.city);
    const resolved = resolveTrailWithCatalog(trail, catalogPlaces);
    res.json({
      trailId: resolved.id,
      catalogResolved: resolved.catalogResolved,
      completeness: resolved.completeness,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
