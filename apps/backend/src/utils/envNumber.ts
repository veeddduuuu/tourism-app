/**
 * Numeric env var with a default. Blank, non-numeric or out-of-range values
 * fall back to the default so a typo can't silently disable a threshold.
 */
export function envNumber(
  name: string,
  fallback: number,
  range: { min?: number; max?: number } = {}
): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  if (range.min != null && n < range.min) return fallback;
  if (range.max != null && n > range.max) return fallback;
  return n;
}
