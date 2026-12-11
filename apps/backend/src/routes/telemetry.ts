import { Router, Request, Response, NextFunction } from 'express';
import { telemetry, telemetryBatchSchema } from '../services/telemetry';
import { getReadinessSnapshot } from '../services/health';
import { apiLimiter } from '../middleware/rateLimit';

const router = Router();

// GET /telemetry/ready — API-scoped dependency readiness check
router.get('/ready', async (_req: Request, res: Response) => {
  const snapshot = await getReadinessSnapshot();
  res.status(snapshot.status === 'ok' ? 200 : 503).json(snapshot);
});

// GET /telemetry/summary — non-PII operational counters and latency summary
router.get('/summary', (_req: Request, res: Response) => {
  res.json(telemetry.summary());
});

// POST /telemetry/events — requires explicit client consent flag
router.post('/events', apiLimiter, (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = telemetryBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Explicit consent and valid allowlisted telemetry events are required',
        code: 'validation_error',
      });
      return;
    }
    const accepted = telemetry.recordConsentedEvents(parsed.data.events);
    res.status(202).json({ accepted, externalProvider: 'not_configured' });
  } catch (err) {
    next(err);
  }
});

export default router;
