import { apiPost } from "../http";

export type MonumentMatch = { id: string; name: string; brief: string | null; source: string | null };
export type MonumentResult =
  | { status: "confirm"; items: MonumentMatch[] }
  | { status: "unknown"; items: [] };

export function scanMonument(city: string, jpeg: string, signal: AbortSignal) {
  return apiPost<MonumentResult>("/ai/monument", { consent: true, city, jpeg }, { signal, timeoutMs: 55_000 });
}
