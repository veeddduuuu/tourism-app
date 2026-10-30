import type { Request, Response, NextFunction, RequestHandler } from 'express';
import {
  ClerkAuthError,
  ClerkTokenVerifier,
  authorizedPartiesFromEnv,
  resolveKeySource,
} from '../services/clerkAuth';
import { ensureUserForClerk, type AppUser } from '../services/identity';

export type AuthUserPayload = AppUser;

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload | null;
    }
  }
}

let verifier: ClerkTokenVerifier | null | undefined;

function getVerifier(): ClerkTokenVerifier | null {
  if (verifier === undefined) {
    let source = null;
    try {
      source = resolveKeySource();
    } catch (err) {
      console.error('[auth] CLERK_JWT_KEY is not a valid PEM public key:', err instanceof Error ? err.message : err);
    }
    verifier = source
      ? new ClerkTokenVerifier(source, { authorizedParties: authorizedPartiesFromEnv() })
      : null;
    if (!verifier) console.warn('[auth] Clerk keys not set; signed-in features are disabled');
  }
  return verifier;
}

/** Test hook: swap the verifier (null = auth not configured). */
export function setVerifierForTests(v: ClerkTokenVerifier | null | undefined): void {
  verifier = v;
}

export function isAuthConfigured(): boolean {
  return getVerifier() !== null;
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function authenticate(token: string): Promise<AuthUserPayload> {
  const v = getVerifier();
  if (!v) throw new ClerkAuthError('Auth is not configured');
  const claims = await v.verify(token);
  return ensureUserForClerk(claims.sub);
}

/** Aaroh user id (uuid) from a request that has passed auth or optionalAuth. */
export function getAuthUserId(req: Request): string | null {
  return req.user?.id ?? null;
}

/**
 * Rejects with 401 unless a valid Clerk session token is sent, and with 503
 * when the server has no Clerk keys.
 */
export const requireAuth: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  const token = bearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized', code: 'auth_required', detail: 'Sign in to continue' });
    return;
  }
  if (!getVerifier()) {
    res.status(503).json({ error: 'Auth is not configured', code: 'auth_not_configured' });
    return;
  }
  try {
    req.user = await authenticate(token);
    next();
  } catch (err) {
    if (err instanceof ClerkAuthError) {
      res.status(401).json({ error: 'Unauthorized', code: 'invalid_token', detail: 'Invalid or expired session' });
      return;
    }
    next(err);
  }
};

/**
 * Populates `req.user` when a valid Clerk token is sent; otherwise continues
 * anonymously (`req.user = null`). Key or database failures also fall back to
 * anonymous so public catalog routes keep working.
 */
export const optionalAuth: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
  req.user = null;
  const token = bearerToken(req);
  if (token && getVerifier()) {
    try {
      req.user = await authenticate(token);
    } catch (err) {
      if (!(err instanceof ClerkAuthError)) {
        console.warn('[auth] optional auth failed, continuing anonymously:', err instanceof Error ? err.message : err);
      }
    }
  }
  next();
};
