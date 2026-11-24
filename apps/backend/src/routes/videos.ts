import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { and, asc, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../db';
import { curatedVideos, places, states } from '../db/schema';
import { parseQuery } from '../utils/parseQuery';

// Curated, hosted place videos. Nothing is generated on demand and only rows
// a curator marked `approved` are served.
const router = Router();

const listQuerySchema = z.object({
  placeId: z.string().uuid().optional(),
  stateId: z.string().uuid().optional(),
  state: z.string().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const videoColumns = {
  id: curatedVideos.id,
  title: curatedVideos.title,
  description: curatedVideos.description,
  mediaUrl: curatedVideos.mediaUrl,
  thumbnailUrl: curatedVideos.thumbnailUrl,
  captionsUrl: curatedVideos.captionsUrl,
  durationS: curatedVideos.durationS,
  language: curatedVideos.language,
  credit: curatedVideos.credit,
  license: curatedVideos.license,
  placeId: curatedVideos.placeId,
  placeName: places.name,
  stateId: curatedVideos.stateId,
  stateName: states.name,
};

const approved = eq(curatedVideos.moderationState, 'approved');

// GET /videos — approved videos, optionally for one place or state
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = parseQuery(listQuerySchema, req.query);
    const conditions: SQL[] = [approved];
    if (q.placeId) conditions.push(eq(curatedVideos.placeId, q.placeId));
    if (q.stateId) conditions.push(eq(curatedVideos.stateId, q.stateId));
    if (q.state) conditions.push(sql`lower(${states.name}) = lower(${q.state})`);
    const where = and(...conditions);

    const [rows, countRows] = await Promise.all([
      db
        .select(videoColumns)
        .from(curatedVideos)
        .leftJoin(places, eq(curatedVideos.placeId, places.id))
        .leftJoin(states, eq(curatedVideos.stateId, states.id))
        .where(where)
        .orderBy(asc(curatedVideos.sortOrder), desc(curatedVideos.createdAt))
        .limit(q.limit)
        .offset((q.page - 1) * q.limit),
      db
        .select({ count: sql<number>`count(*)`.mapWith(Number) })
        .from(curatedVideos)
        .leftJoin(states, eq(curatedVideos.stateId, states.id))
        .where(where),
    ]);

    res.json({ data: rows, total: countRows[0]?.count ?? 0, page: q.page, limit: q.limit });
  } catch (err) {
    const cause = err && typeof err === 'object' ? (err as {cause?: {code?: string}}).cause : null;
    if (cause?.code === '42P01' || cause?.code === '42703') {
      res.status(503).json({error:'The approved video catalog is not configured yet.',code:'video_catalog_not_ready'});
      return;
    }
    next(err);
  }
});

// GET /videos/:id — one approved video
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const rows = id.success
      ? await db
          .select(videoColumns)
          .from(curatedVideos)
          .leftJoin(places, eq(curatedVideos.placeId, places.id))
          .leftJoin(states, eq(curatedVideos.stateId, states.id))
          .where(and(approved, eq(curatedVideos.id, id.data)))
          .limit(1)
      : [];
    if (!rows.length) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    const cause = err && typeof err === 'object' ? (err as {cause?: {code?: string}}).cause : null;
    if (cause?.code === '42P01' || cause?.code === '42703') {
      res.status(503).json({error:'The approved video catalog is not configured yet.',code:'video_catalog_not_ready'});
      return;
    }
    next(err);
  }
});

export default router;
