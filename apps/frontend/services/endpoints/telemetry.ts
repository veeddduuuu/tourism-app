import { deviceConsent } from "../../lib/deviceConsent";
import { apiGet, apiPost } from "../http";
import { buildConsentedBatch, type TelemetryEventName } from "../../lib/telemetry";

export interface TelemetryReadiness {
  status: "ok" | "degraded";
  ts: string;
  uptimeS: number;
  dependencies: {
    database: "ok" | "error";
    redis: "ok" | "unavailable" | "not_configured";
  };
}

export interface TelemetrySummary {
  uptimeS: number;
  externalProvider: "not_configured";
  privacyNote: string;
  requests: {
    total: number;
    status2xx: number;
    status4xx: number;
    status5xx: number;
  };
  routes: Array<{
    route: string;
    count: number;
    errors: number;
    avgMs: number;
    maxMs: number;
  }>;
  recentErrors: Array<{
    at: string;
    requestId: string;
    route: string;
    method: string;
    status: number;
  }>;
  consentedEvents: Record<string, number>;
}

export function getTelemetryReadiness(signal?: AbortSignal) {
  return apiGet<TelemetryReadiness>("/telemetry/ready", undefined, { signal });
}

export function getTelemetrySummary(signal?: AbortSignal) {
  return apiGet<TelemetrySummary>("/telemetry/summary", undefined, { signal });
}

export async function recordConsentedEvent(name: TelemetryEventName, tag?: string): Promise<void> {
  const payload = buildConsentedBatch(name, tag, await deviceConsent().catch(() => false));
  if (!payload) return;
  try {
    await apiPost<{ accepted: number }>("/telemetry/events", payload, { timeoutMs: 4000 });
  } catch {
    // Telemetry must never interrupt user journeys.
  }
}
