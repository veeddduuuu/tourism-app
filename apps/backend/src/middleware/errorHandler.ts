import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation error', code: 'validation_error', details: err.errors });
    return;
  }

  // Malformed JSON body from express.json().
  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON body', code: 'invalid_json' });
    return;
  }

  console.error(`[error] rid=${req.id}`, err instanceof Error ? err.stack : err);
  res.status(500).json({ error: 'Internal server error', code: 'internal_error' });
}

/**
 * Logs an upstream (Groq, Bhashini, …) failure with the request id and returns
 * a client-safe message. Provider payloads and stack traces stay in the log.
 */
export function logUpstreamError(req: Request, label: string, err: unknown): void {
  console.error(`[${label}] rid=${req.id}`, err instanceof Error ? err.message : err);
}
