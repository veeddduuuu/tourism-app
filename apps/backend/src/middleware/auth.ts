import type { Request, Response, NextFunction, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthUserPayload {
  id: string;
  email: string;
  name?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload | null;
    }
  }
}

const getJwtSecret = (): string => {
  return process.env.JWT_SECRET || 'dev-secret-key-change-in-production';
};

export const verifyToken = (token: string): AuthUserPayload | null => {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthUserPayload;
    return decoded;
  } catch {
    return null;
  }
};

export const generateToken = (payload: AuthUserPayload): string => {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
};

/** User id from a request that has passed auth or optionalAuth middleware. */
export function getAuthUserId(req: Request): string | null {
  return req.user?.id ?? null;
}

/**
 * Required authentication middleware — rejects with 401 if missing/invalid Bearer token.
 */
export const requireAuth: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized', detail: 'Missing or malformed Authorization header' });
    return;
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);

  if (!payload) {
    res.status(401).json({ error: 'Unauthorized', detail: 'Invalid or expired token' });
    return;
  }

  req.user = payload;
  next();
};

/**
 * Optional authentication middleware — populates `req.user` if valid token is provided,
 * but allows anonymous requests (`req.user = null`).
 */
export const optionalAuth: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    req.user = verifyToken(token);
  } else {
    req.user = null;
  }
  next();
};
