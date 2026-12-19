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

  if (err && typeof err === "object" && "type" in err && err.type === "entity.too.large") {
    res.status(413).json({error:"Request body too large",code:"payload_too_large"});
    return;
  }

  // Malformed JSON body from express.json().
  if (err && typeof err === 'object' && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON body', code: 'invalid_json' });
    return;
  }

  console.error(`[error] rid=${req.id}`, err instanceof Error ? err.name : "unknown");
  res.status(500).json({ error: 'Internal server error', code: 'internal_error' });
}

/**
 * Logs an upstream (Groq, OpenRouter, …) failure with the request id and returns
 * a client-safe message. Only the error class is logged.
 */
export function logUpstreamError(req: Request, label: string, err: unknown): void {
  console.error(`[${label}] rid=${req.id}`, err instanceof Error ? err.name : "unknown");
}
