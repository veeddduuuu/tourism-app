import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getAuthUserId, optionalAuth, requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimit';
import { ClerkApiError, createClerkUser, isClerkApiConfigured } from '../services/clerkApi';

// Clerk is the identity provider. These routes only expose the backend's view
// of the Clerk session; there is no Aaroh password store.
const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

// GET /auth/session — whether the Bearer token is a valid Clerk session
router.get('/session', optionalAuth, (req: Request, res: Response) => {
  const userId = getAuthUserId(req);
  res.json({
    authenticated: Boolean(userId),
    userId,
    clerkUserId: req.user?.clerkUserId ?? null,
  });
});

// GET /auth/me — the Aaroh user mapped to the Clerk session
router.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = req.user!;
  res.json({
    user: {
      id: user.id,
      clerkUserId: user.clerkUserId,
      email: user.email,
      name: user.name,
    },
  });
});

/**
 * POST /auth/register — creates the Clerk user server-side so the app can sign
 * in with the password straight away (no email-code step). Needs
 * CLERK_SECRET_KEY; existing accounts answer 200 so the client just signs in.
 */
router.post('/register', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!isClerkApiConfigured()) {
      res.status(503).json({ error: 'Auth is not configured', code: 'auth_not_configured' });
      return;
    }

    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Enter a valid email and a password of at least 8 characters',
        code: 'validation_error',
      });
      return;
    }

    try {
      await createClerkUser(parsed.data.email.trim(), parsed.data.password);
      res.status(201).json({ created: true });
    } catch (err) {
      if (err instanceof ClerkApiError && err.status === 422) {
        const first = err.errors[0];
        if (/exist|taken|already|identifier/i.test(`${first?.code ?? ''} ${first?.message ?? ''}`)) {
          res.status(200).json({ created: false, existing: true });
          return;
        }
        // Password policy, breached password, etc. Clerk's message is user-facing.
        res.status(422).json({
          error: first?.message ?? 'Could not create the account',
          code: 'registration_rejected',
        });
        return;
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
});

export default router;
