import { Router } from 'express';
import { z } from 'zod';
import { NEARBY_CATEGORIES } from '@aaroh/shared';
import { searchNearbyServices } from '../services/tripNearby';

const router = Router();
const nearbyRequest = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  category: z.enum(NEARBY_CATEGORIES),
});

router.post('/nearby', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const parsed = nearbyRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Choose a nearby category and share a valid location.' });
    return;
  }
  const controller = new AbortController();
  const stop = () => controller.abort();
  res.on('close', stop);
  try {
    const { lat, lng, category } = parsed.data;
    const result = await searchNearbyServices({ lat, lng }, category, controller.signal);
    if (!controller.signal.aborted) res.json(result);
  } catch {
    if (!controller.signal.aborted) res.status(503).json({ error: 'Nearby search is unavailable. Try again or open Maps.' });
  } finally {
    res.off('close', stop);
  }
});

export default router;
