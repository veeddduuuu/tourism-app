import { Router } from 'express';
import { z } from 'zod';
import { askBharat, getAskBharatSuggestions } from '../services/askBharat';

export const askBharatSchema = z.object({
  question: z.string().trim().min(1).max(600),
  city: z.string().trim().min(1).max(100),
  place: z.string().trim().min(1).max(120).optional(),
  date: z.string().trim().min(1).max(32).optional(),
  language: z.string().trim().min(1).max(20).default('en'),
}).strict();

const router = Router();

router.get('/suggestions', (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 100) : undefined;
  res.json(getAskBharatSuggestions(city || undefined));
});

router.post('/', (req, res, next) => {
  const parsed = askBharatSchema.safeParse(req.body);
  if (!parsed.success) { next(parsed.error); return; }
  res.json(askBharat(parsed.data));
});

export default router;
