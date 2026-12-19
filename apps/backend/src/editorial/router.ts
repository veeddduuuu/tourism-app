import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { parseQuery } from '../utils/parseQuery';
import { EDITORIAL_KINDS, SEASON_TAGS } from './types';
import {
  buildCatalogReferenceIndex,
  loadCinemaAssetsPack,
  loadEditorialPack,
  validateEditorialPack,
} from './validator';
import {
  resolveCinemaMaterial,
  selectDailyEditorial,
  validateAndFilterCinemaAssets,
} from './publisher';

const dailyQuerySchema = z.object({
  city: z.string().trim().min(1).max(80).optional(),
  state: z.string().trim().min(1).max(80).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }, 'Use a valid calendar date')
    .optional(),
  season: z.enum(SEASON_TAGS).optional(),
  kind: z.enum(EDITORIAL_KINDS).optional(),
  language: z.string().trim().min(2).max(16).optional(),
  quietDay: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(24).default(6),
});

export interface EditorialRouterDeps {
  getEntries?: () => unknown[];
  getCinemaAssets?: () => unknown[];
}

export function createEditorialRouter(deps: EditorialRouterDeps = {}): Router {
  const router = Router();
  const loadEntries = deps.getEntries ?? loadEditorialPack;
  const loadCinema = deps.getCinemaAssets ?? loadCinemaAssetsPack;

  // GET /daily — deterministic daily editorial rotation with geographic fallback
  router.get('/daily', (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = parseQuery(dailyQuerySchema, req.query);
      const date = q.date ? new Date(`${q.date}T09:00:00+05:30`) : new Date();
      const result = selectDailyEditorial(loadEntries(), loadCinema(), {
        city: q.city,
        state: q.state,
        date,
        season: q.season,
        kind: q.kind,
        language: q.language,
        quietDay: q.quietDay,
        limit: q.limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // GET /cinema — preserved cinema material and related story links
  router.get('/cinema', (req: Request, res: Response, next: NextFunction) => {
    try {
      const stateFilter =
        typeof req.query.state === 'string' && req.query.state.trim()
          ? req.query.state.trim().toLowerCase()
          : null;
      const assets = validateAndFilterCinemaAssets(
        loadCinema(),
        buildCatalogReferenceIndex([])
      );
      const filtered = stateFilter
        ? assets.filter((a) => a.state.toLowerCase() === stateFilter)
        : assets;
      res.json({ items: filtered, total: filtered.length });
    } catch (err) {
      next(err);
    }
  });

  // GET /items/:id — single active, validated editorial item with cinema links
  router.get('/items/:id', (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().trim().min(1).max(160).parse(req.params.id);
      const rawEntries = loadEntries();
      const rawCinema = loadCinema();
      const report = validateEditorialPack(rawEntries, rawCinema);
      const match = report.publishableEntries.find((e) => e.id === id);
      if (!match) {
        res.status(404).json({ error: 'Editorial item not available', code: 'editorial_not_found' });
        return;
      }
      const cinemaAssets = validateAndFilterCinemaAssets(rawCinema);
      res.json({
        item: match,
        cinemaMaterial: resolveCinemaMaterial(match, cinemaAssets),
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
