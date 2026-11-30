import { z, ZodTypeAny } from 'zod';

/**
 * Parses and validates query parameters against a Zod schema and returns the
 * schema's output type (defaults applied, coercions done).
 * On validation failure, re-throws the ZodError for the errorHandler middleware to catch (→ 400).
 */
export function parseQuery<S extends ZodTypeAny>(schema: S, query: unknown): z.output<S> {
  return schema.parse(query);
}
