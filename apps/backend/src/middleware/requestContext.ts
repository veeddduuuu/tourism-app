import { randomUUID } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { telemetry } from '../services/telemetry';

declare global {
  namespace Express {
    interface Request {
      id: string;
    }
  }
}

const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** Stable machine-readable code for error bodies that do not set their own. */
export function defaultErrorCode(status: number): string {
  if (status === 400) return 'bad_request';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 422) return 'unprocessable';
  if (status === 429) return 'rate_limited';
  if (status === 502) return 'upstream_error';
  if (status === 503) return 'unavailable';
  return status >= 500 ? 'internal_error' : 'error';
}

/**
 * Error envelope shared by every route: { error, code, detail?, requestId }.
 * Success bodies are left untouched so existing clients keep working.
 */
export function withErrorEnvelope(body: unknown, status: number, requestId: string): unknown {
  if (status < 400 || !body || typeof body !== 'object' || Array.isArray(body)) return body;
  const b = body as Record<string, unknown>;
  const error =
    typeof b.error === 'string' ? b.error : typeof b.message === 'string' ? b.message : 'Request failed';
  const { message: _message, status: _status, ...rest } = b;
  return {
    ...rest,
    error,
    code: typeof b.code === 'string' ? b.code : defaultErrorCode(status),
    requestId,
  };
}

/**
 * Assigns `req.id` (reusing a sane inbound X-Request-Id), echoes it in the
 * response header and stamps it into error bodies so a user-visible failure
 * can be matched to the server log line.
 */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const inbound = req.header('x-request-id');
  req.id = inbound && SAFE_ID.test(inbound) ? inbound : randomUUID();
  res.setHeader('X-Request-Id', req.id);

  const startedAt = Date.now();
  res.on('finish', () => {
    telemetry.recordRequest({
      method: req.method,
      url: req.originalUrl ?? req.url ?? '/',
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
      requestId: req.id,
    });
  });

  const json = res.json.bind(res);
  res.json = (body?: unknown) => json(withErrorEnvelope(body, res.statusCode, req.id));
  next();
}
