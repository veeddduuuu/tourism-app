import { z } from 'zod';

export const ALLOWED_EVENT_NAMES = [
  'screen_view',
  'search',
  'plan_started',
  'plan_completed',
  'festival_matched',
  'place_opened',
  'story_played',
  'offline_pack_downloaded',
  'route_optimized',
  'budget_logged',
  'companion_opened',
  'safety_opened',
] as const;

export type TelemetryEventName = (typeof ALLOWED_EVENT_NAMES)[number];

export const telemetryBatchSchema = z.object({
  consented: z.literal(true),
  events: z
    .array(
      z.object({
        name: z.enum(ALLOWED_EVENT_NAMES),
        tag: z
          .string()
          .trim()
          .max(48)
          .regex(/^[a-zA-Z0-9_:/ -]*$/)
          .optional(),
      })
    )
    .min(1)
    .max(20),
});

export interface RouteMetric {
  route: string;
  count: number;
  errors: number;
  avgMs: number;
  maxMs: number;
}

export interface SanitizedErrorRecord {
  at: string;
  requestId: string;
  route: string;
  method: string;
  status: number;
}

const UUID_SEGMENT = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const NUMERIC_SEGMENT = /\/\d+(?=\/|$)/g;
const MAX_ROUTES = 80;
const MAX_RECENT_ERRORS = 30;
const MAX_EVENT_BUCKETS = 120;

/** Strip query strings and dynamic UUID/numeric IDs so telemetry never stores PII or coordinates. */
export function normalizeTelemetryPath(rawUrl: string): string {
  const pathOnly = rawUrl.split('?')[0] || '/';
  const collapsed = pathOnly.replace(UUID_SEGMENT, '/:id').replace(NUMERIC_SEGMENT, '/:num');
  return collapsed.slice(0, 96);
}

interface RouteCounter {
  count: number;
  errors: number;
  totalMs: number;
  maxMs: number;
}

export class TelemetryRegistry {
  private readonly startedAt = Date.now();
  private totalRequests = 0;
  private status2xx = 0;
  private status4xx = 0;
  private status5xx = 0;
  private readonly routes = new Map<string, RouteCounter>();
  private readonly recentErrors: SanitizedErrorRecord[] = [];
  private readonly eventCounts = new Map<string, number>();

  recordRequest(input: {
    method: string;
    url: string;
    status: number;
    durationMs: number;
    requestId: string;
  }): void {
    const route = normalizeTelemetryPath(input.url);
    const ms = Math.max(0, Math.round(input.durationMs));
    this.totalRequests += 1;
    if (input.status >= 500) this.status5xx += 1;
    else if (input.status >= 400) this.status4xx += 1;
    else if (input.status >= 200 && input.status < 300) this.status2xx += 1;

    let counter = this.routes.get(route);
    if (!counter) {
      if (this.routes.size >= MAX_ROUTES) counter = undefined;
      else {
        counter = { count: 0, errors: 0, totalMs: 0, maxMs: 0 };
        this.routes.set(route, counter);
      }
    }
    if (counter) {
      counter.count += 1;
      if (input.status >= 500) counter.errors += 1;
      counter.totalMs += ms;
      if (ms > counter.maxMs) counter.maxMs = ms;
    }

    if (input.status >= 500) {
      this.recentErrors.unshift({
        at: new Date().toISOString(),
        requestId: input.requestId,
        route,
        method: input.method.toUpperCase().slice(0, 10),
        status: input.status,
      });
      if (this.recentErrors.length > MAX_RECENT_ERRORS) {
        this.recentErrors.length = MAX_RECENT_ERRORS;
      }
    }
  }

  recordConsentedEvents(events: Array<{ name: TelemetryEventName; tag?: string }>): number {
    let accepted = 0;
    for (const event of events) {
      const cleanTag = event.tag?.trim();
      const key = cleanTag ? `${event.name}:${cleanTag}` : event.name;
      if (!this.eventCounts.has(key) && this.eventCounts.size >= MAX_EVENT_BUCKETS) continue;
      this.eventCounts.set(key, (this.eventCounts.get(key) ?? 0) + 1);
      accepted += 1;
    }
    return accepted;
  }

  summary() {
    const routeMetrics: RouteMetric[] = [...this.routes.entries()]
      .map(([route, c]) => ({
        route,
        count: c.count,
        errors: c.errors,
        avgMs: c.count ? Math.round(c.totalMs / c.count) : 0,
        maxMs: c.maxMs,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 25);

    const events = Object.fromEntries(
      [...this.eventCounts.entries()].sort((a, b) => b[1] - a[1])
    );

    return {
      uptimeS: Math.floor((Date.now() - this.startedAt) / 1000),
      externalProvider: 'not_configured' as const,
      privacyNote: 'In-process non-PII counters only; external telemetry SaaS requires approved provider keys and consent policy.',
      requests: {
        total: this.totalRequests,
        status2xx: this.status2xx,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
      },
      routes: routeMetrics,
      recentErrors: [...this.recentErrors],
      consentedEvents: events,
    };
  }
}

export const telemetry = new TelemetryRegistry();
