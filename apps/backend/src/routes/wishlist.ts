import { Router } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth } from '../middleware/auth';

const entry = z.object({
  id: z.string().uuid().transform(id => id.toLowerCase()),
  note: z.string().max(500),
  theme: z.string().max(80),
  trip: z.string().max(80),
  date: z.union([z.literal(''), z.string().date()]),
  visited: z.boolean(),
  dismissed: z.boolean(),
  updatedAt: z.string().datetime(),
  source: z.literal('import'),
}).strict();

export const snapshot = z.object({
  owner: z.string().min(1),
  revision: z.number().int().nonnegative().max(2147483646),
  entries: z.array(entry).max(40).refine(rows => new Set(rows.map(r => r.id)).size === rows.length),
}).strict();

// The authenticated Aaroh UUID is the sole database key. The Clerk ID in
// the body is a precondition in case the session changed during a request.
const router = Router();
router.use(requireAuth);
router.get('/', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    const { rows } = await db.execute(sql`
      SELECT revision, entries FROM wishlist_collections WHERE user_id = ${req.user!.id}
    `);
    res.json({ owner: req.user!.clerkUserId, ...(rows[0] ?? { revision: 0, entries: [] }) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = snapshot.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid saved places', code: 'invalid_wishlist' });
      return;
    }
    const { owner, revision, entries } = parsed.data;
    if (owner !== req.user!.clerkUserId) {
      res.status(403).json({ error: 'Session changed', code: 'wishlist_owner_changed' });
      return;
    }
    const id = req.user!.id;
    const value = JSON.stringify(entries);
    // Concurrent first imports and subsequent updates both compare atomically.
    const { rows } = await db.execute(revision === 0 ? sql`
      INSERT INTO wishlist_collections (user_id, revision, entries)
      VALUES (${id}, 1, ${value}::jsonb)
      ON CONFLICT (user_id) DO NOTHING RETURNING revision
    ` : sql`
      UPDATE wishlist_collections SET entries = ${value}::jsonb, revision = revision + 1
      WHERE user_id = ${id} AND revision = ${revision} RETURNING revision
    `);
    if (!rows.length) {
      res.status(409).json({ error: 'Saved places changed', code: 'wishlist_conflict' });
      return;
    }
    res.set('Cache-Control', 'private, no-store').json({ owner, revision: revision + 1, entries });
  } catch (error) { next(error); }
});

export default router;
