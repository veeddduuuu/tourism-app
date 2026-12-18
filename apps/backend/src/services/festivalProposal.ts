import { checkItinerary, dayStops, reviseDay, stopKey, type DayStop } from '@aaroh/shared';
import { z } from 'zod';
import type { ItineraryDay } from '../tripPlanner/types';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Enter a valid ISO date');

export const festivalChoiceSchema = z.enum([
  'include_celebration',
  'avoid_affected_areas',
  'keep_current_plan',
]);

export type FestivalChoice = z.infer<typeof festivalChoiceSchema>;

export const calendarProposalSchema = z
  .object({
    proposalId: z.string().trim().min(1).max(120),
    eventId: z.string().trim().min(1).max(120),
    eventName: z.string().trim().min(1).max(160),
    occurrence: z.object({
      verified: z.boolean(),
      startDate: isoDate,
      endDate: isoDate,
      label: z.string().trim().max(160).optional(),
      uncertain: z.boolean().optional(),
    }),
    source: z.object({
      label: z.string().trim().min(1).max(160),
      url: z.string().url().max(400).optional(),
      freshness: z.string().trim().max(80).optional(),
    }),
    locality: z.object({
      city: z.string().trim().max(80).optional(),
      state: z.string().trim().max(80).optional(),
      scope: z.enum(['city', 'state', 'national']),
    }),
    start: isoDate,
    end: isoDate,
    affectedStopIds: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
    accessEvidence: z.object({
      status: z.enum(['confirmed', 'unconfirmed', 'none']),
      summary: z.string().trim().min(1).max(400),
      sourceUrl: z.string().url().max(400).optional(),
    }),
    choice: festivalChoiceSchema,
    tripRevision: z.string().trim().min(1).max(128),
    alternatives: z
      .array(
        z.object({
          stopId: z.string().trim().max(120).optional(),
          name: z.string().trim().min(1).max(160),
          reason: z.string().trim().min(1).max(240),
        }),
      )
      .max(10)
      .default([]),
  })
  .refine((value) => value.end >= value.start, {
    message: 'Proposal end date must be on or after start date.',
    path: ['end'],
  })
  .refine((value) => value.occurrence.endDate >= value.occurrence.startDate, {
    message: 'Occurrence end date must be on or after start date.',
    path: ['occurrence', 'endDate'],
  });

export type CalendarProposal = z.infer<typeof calendarProposalSchema>;

export interface AcceptedFestivalRecord {
  proposalId: string;
  eventId: string;
  eventName: string;
  choice: FestivalChoice;
  locality: CalendarProposal['locality'];
  start: string;
  end: string;
  occurrence: CalendarProposal['occurrence'];
  source: CalendarProposal['source'];
  accessEvidence: CalendarProposal['accessEvidence'];
  affectedDays: number[];
  appliedAt: string;
}

export interface FestivalUndoSnapshot {
  proposalId: string;
  eventName: string;
  appliedAt: string;
  before: Record<string, unknown>;
}

export type FestivalProposalErrorCode =
  | 'duplicate_proposal'
  | 'stale_revision'
  | 'no_overlap'
  | 'locked_stop_conflict'
  | 'budget_conflict'
  | 'invalid_plan'
  | 'no_undo';

export class FestivalProposalError extends Error {
  readonly code: FestivalProposalErrorCode;
  readonly httpStatus: number;

  constructor(code: FestivalProposalErrorCode, message: string, httpStatus = 422) {
    super(message);
    this.name = 'FestivalProposalError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface FestivalDayDiff {
  index: number;
  date: string;
  before: ItineraryDay;
  after: ItineraryDay;
  removedStops: string[];
  addedStops: string[];
}

export interface FestivalProposalPreview {
  proposalId: string;
  eventId: string;
  eventName: string;
  choice: FestivalChoice;
  currentRevision: string;
  overlappingDays: number[];
  changes: FestivalDayDiff[];
  budgetDelta: number;
  preservesStopOrder: boolean;
  warnings: string[];
  conflicts: Array<{ code: FestivalProposalErrorCode; message: string }>;
  canApply: boolean;
  nextPlan: Record<string, unknown>;
}

/** Deterministic cross-runtime 64-bit FNV-1a hex digest (matches frontend). */
function fnvDigest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    'rev-' +
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

/**
 * Compute a deterministic revision token for any trip plan.
 * Shared across itinerary edits, route changes, and festival proposals so stale
 * revisions are detected before applying or undoing changes.
 */
export function computeTripRevision(plan: Record<string, unknown>): string {
  const tripId = String(plan.trip_id ?? '');
  const itinerary = plan.itinerary as { days?: ItineraryDay[] } | undefined;
  const days = Array.isArray(itinerary?.days) ? itinerary.days : [];
  const budget = plan.budget as { total?: number; currency?: string } | undefined;
  const accepted = Array.isArray(plan.accepted_festivals)
    ? (plan.accepted_festivals as AcceptedFestivalRecord[])
        .map((item) => [item.proposalId, item.eventId, item.choice, item.start, item.end])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    : [];

  const canonical = JSON.stringify({
    tripId,
    days: days.map((day) => ({
      date: day.date,
      city: day.city ?? '',
      stops: dayStops(day).map((stop) => [stopKey(stop), Boolean(stop.locked)]),
      morning: day.morning ?? '',
      afternoon: day.afternoon ?? '',
      evening: day.evening ?? '',
      estimated_cost: Number(day.estimated_cost ?? 0),
      weather_note: day.weather_note ?? '',
    })),
    budgetTotal: Number(budget?.total ?? 0),
    accepted,
  });

  return fnvDigest(canonical);
}

function matchesAffectedStop(stop: DayStop, affectedIds: Set<string>): boolean {
  if (affectedIds.size === 0) return false;
  if (stop.place_id && affectedIds.has(stop.place_id.toLowerCase())) return true;
  if (affectedIds.has(stopKey(stop).toLowerCase())) return true;
  if (affectedIds.has(stop.name.trim().toLowerCase())) return true;
  return false;
}

function appendAdvisoryNote(existing: string, line: string): string {
  const trimmed = existing.trim();
  if (!trimmed) return line;
  if (trimmed.includes(line)) return trimmed;
  return `${trimmed} | ${line}`;
}

function choiceSummary(choice: FestivalChoice): string {
  if (choice === 'include_celebration') return 'Include celebration';
  if (choice === 'avoid_affected_areas') return 'Avoid affected areas';
  return 'Keep current plan';
}

export function previewFestivalProposal(
  plan: Record<string, unknown>,
  proposal: CalendarProposal,
  cap?: number,
): FestivalProposalPreview {
  const itinerary = plan.itinerary as { summary?: string; days?: ItineraryDay[] } | undefined;
  const days = Array.isArray(itinerary?.days) ? itinerary.days : null;
  const budget = plan.budget as { total?: number; currency?: string } | undefined;
  if (!days || !days.length || !budget || typeof budget.total !== 'number') {
    throw new FestivalProposalError('invalid_plan', 'Trip plan is missing itinerary days or budget.');
  }

  const currentRevision = computeTripRevision(plan);
  const conflicts: Array<{ code: FestivalProposalErrorCode; message: string }> = [];
  const warnings: string[] = [];

  const accepted = Array.isArray(plan.accepted_festivals)
    ? (plan.accepted_festivals as AcceptedFestivalRecord[])
    : [];

  const duplicate = accepted.find(
    (entry) =>
      entry.proposalId === proposal.proposalId ||
      (entry.eventId === proposal.eventId &&
        entry.start === proposal.start &&
        entry.end === proposal.end),
  );
  if (duplicate) {
    conflicts.push({
      code: 'duplicate_proposal',
      message: `${proposal.eventName} has already been applied to this trip (${choiceSummary(duplicate.choice)}). Undo the earlier decision before applying a new one.`,
    });
  }

  if (proposal.tripRevision !== currentRevision) {
    conflicts.push({
      code: 'stale_revision',
      message: 'This trip changed after the festival preview was generated. Refresh the preview before applying.',
    });
  }

  const overlappingDays = days
    .map((day, index) => ({ day, index }))
    .filter(({ day }) => day.date >= proposal.start && day.date <= proposal.end)
    .map(({ index }) => index);

  if (overlappingDays.length === 0) {
    conflicts.push({
      code: 'no_overlap',
      message: `${proposal.eventName} (${proposal.start} to ${proposal.end}) does not overlap this trip's dates.`,
    });
  }

  if (!proposal.occurrence.verified || proposal.occurrence.uncertain) {
    warnings.push(
      `Dates for ${proposal.eventName} are not independently confirmed (${proposal.source.label}). Confirm local dates before changing bookings.`,
    );
  }

  if (proposal.locality.scope !== 'city') {
    warnings.push(
      `${proposal.eventName} is listed with ${proposal.locality.scope} scope. Confirm whether local venues in your trip city are affected.`,
    );
  }

  if (proposal.accessEvidence.status !== 'confirmed') {
    warnings.push(
      'Access changes are unconfirmed; no monument closure is inferred from the festival listing.',
    );
  }

  const affectedSet = new Set(proposal.affectedStopIds.map((id) => id.trim().toLowerCase()));
  const nextDays: ItineraryDay[] = days.map((day) => structuredClone(day));
  const changes: FestivalDayDiff[] = [];
  let preservesStopOrder = true;

  for (const dayIndex of overlappingDays) {
    const beforeDay = days[dayIndex];
    const currentStops = dayStops(beforeDay);
    const affectedStops = currentStops.filter((stop) => matchesAffectedStop(stop, affectedSet));
    let updatedDay: ItineraryDay = structuredClone(beforeDay);
    const removedStops: string[] = [];
    const addedStops: string[] = [];

    const advisoryPrefix = `Festival (${choiceSummary(proposal.choice)}): ${proposal.eventName}`;
    const noteText =
      proposal.accessEvidence.status === 'confirmed'
        ? `${advisoryPrefix} — ${proposal.accessEvidence.summary}`
        : `${advisoryPrefix} — ${proposal.accessEvidence.summary} (confirm locally)`;

    if (proposal.choice === 'include_celebration') {
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? '', noteText);
      if (affectedStops.length > 0 && proposal.accessEvidence.status === 'confirmed') {
        warnings.push(
          `Day ${dayIndex + 1}: ${affectedStops.map((s) => s.name).join(', ')} may have crowd or timing changes during ${proposal.eventName}.`,
        );
      }
    } else if (proposal.choice === 'avoid_affected_areas') {
      if (proposal.accessEvidence.status === 'confirmed' && affectedStops.length > 0) {
        const lockedAffected = affectedStops.filter((stop) => stop.locked);
        if (lockedAffected.length > 0) {
          conflicts.push({
            code: 'locked_stop_conflict',
            message: `Day ${dayIndex + 1}: unlock ${lockedAffected.map((s) => s.name).join(', ')} before avoiding affected stops, or choose Keep current plan.`,
          });
        } else {
          const remaining = currentStops.filter((stop) => !matchesAffectedStop(stop, affectedSet));
          const replacements: DayStop[] = [];
          for (const alt of proposal.alternatives) {
            if (remaining.length + replacements.length >= currentStops.length) break;
            if (
              remaining.some((s) => s.name.toLowerCase() === alt.name.toLowerCase()) ||
              replacements.some((s) => s.name.toLowerCase() === alt.name.toLowerCase())
            ) {
              continue;
            }
            replacements.push({
              name: alt.name,
              place_id: alt.stopId ?? null,
              from_catalog: Boolean(alt.stopId),
              category: null,
              lat: null,
              lng: null,
              locked: false,
            });
          }

          const nextStops = [...remaining, ...replacements];
          if (nextStops.length === 0) {
            warnings.push(
              `Day ${dayIndex + 1}: all stops are marked affected and no alternative stop was supplied; keeping current stops with an advisory note.`,
            );
          } else {
            // Preserve locked positions: if any surviving locked stop shifted index, refuse automatic reorder.
            const lockedShifted = currentStops.some((stop, idx) => {
              if (!stop.locked) return false;
              const nextStop = nextStops[idx];
              return !nextStop || stopKey(nextStop) !== stopKey(stop);
            });
            if (lockedShifted) {
              preservesStopOrder = false;
              conflicts.push({
                code: 'locked_stop_conflict',
                message: `Day ${dayIndex + 1}: removing affected stops would shift a locked stop. Unlock it first or keep the current plan.`,
              });
            } else {
              updatedDay = reviseDay(updatedDay, nextStops);
              removedStops.push(...affectedStops.map((s) => s.name));
              addedStops.push(...replacements.map((s) => s.name));
            }
          }
        }
      }
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? '', noteText);
    } else {
      // keep_current_plan: preserve every stop, slot, order, and budget untouched; record advisory note only.
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? '', noteText);
    }

    nextDays[dayIndex] = updatedDay;
    changes.push({
      index: dayIndex,
      date: beforeDay.date,
      before: beforeDay,
      after: updatedDay,
      removedStops,
      addedStops,
    });
  }

  const budgetCap =
    cap ??
    ((plan.request as { budget?: { amount?: number } } | undefined)?.budget?.amount);
  const baseChecks = checkItinerary(days, budget.total, budgetCap).filter(
    (item) => item.status === 'conflict',
  );
  const nextChecks = checkItinerary(nextDays, budget.total, budgetCap).filter(
    (item) => item.status === 'conflict',
  );
  const newCheckConflicts = nextChecks.filter(
    (check) =>
      !baseChecks.some(
        (existing) =>
          existing.code === check.code &&
          existing.day === check.day &&
          existing.message === check.message,
      ),
  );
  for (const check of newCheckConflicts) {
    conflicts.push({
      code: 'budget_conflict',
      message: check.message,
    });
  }

  const now = new Date().toISOString();
  const { festival_undo: _oldUndo, ...baseWithoutUndo } = plan;
  const acceptedRecord: AcceptedFestivalRecord = {
    proposalId: proposal.proposalId,
    eventId: proposal.eventId,
    eventName: proposal.eventName,
    choice: proposal.choice,
    locality: proposal.locality,
    start: proposal.start,
    end: proposal.end,
    occurrence: proposal.occurrence,
    source: proposal.source,
    accessEvidence: proposal.accessEvidence,
    affectedDays: overlappingDays,
    appliedAt: now,
  };

  const prevMeta = (plan.meta ?? {}) as Record<string, unknown>;
  const nextPlan: Record<string, unknown> = {
    ...structuredClone(baseWithoutUndo),
    itinerary: {
      ...(itinerary ?? {}),
      days: nextDays,
    },
    accepted_festivals: [...accepted, acceptedRecord],
    festival_undo: {
      proposalId: proposal.proposalId,
      eventName: proposal.eventName,
      appliedAt: now,
      before: structuredClone(baseWithoutUndo),
    } satisfies FestivalUndoSnapshot,
    meta: {
      ...prevMeta,
      edit_count: (Number(prevMeta.edit_count) || 0) + 1,
      last_edited_at: now,
    },
  };

  return {
    proposalId: proposal.proposalId,
    eventId: proposal.eventId,
    eventName: proposal.eventName,
    choice: proposal.choice,
    currentRevision,
    overlappingDays,
    changes,
    budgetDelta: 0,
    preservesStopOrder,
    warnings,
    conflicts,
    canApply: conflicts.length === 0,
    nextPlan,
  };
}

export function applyFestivalProposal(
  plan: Record<string, unknown>,
  rawProposal: unknown,
  cap?: number,
): { plan: Record<string, unknown>; preview: FestivalProposalPreview } {
  const parsed = calendarProposalSchema.safeParse(rawProposal);
  if (!parsed.success) {
    throw new FestivalProposalError(
      'invalid_plan',
      parsed.error.issues[0]?.message || 'Festival proposal is incomplete or invalid.',
      400,
    );
  }
  const preview = previewFestivalProposal(plan, parsed.data, cap);
  if (!preview.canApply) {
    const first = preview.conflicts[0];
    const status =
      first.code === 'duplicate_proposal' || first.code === 'stale_revision' ? 409 : 422;
    throw new FestivalProposalError(first.code, first.message, status);
  }
  return { plan: preview.nextPlan, preview };
}

export function undoFestivalProposal(
  plan: Record<string, unknown>,
  expectedRevision?: string,
): Record<string, unknown> {
  const currentRevision = computeTripRevision(plan);
  if (expectedRevision && expectedRevision !== currentRevision) {
    throw new FestivalProposalError(
      'stale_revision',
      'This trip changed after the festival edit. Reload before undoing.',
      409,
    );
  }
  const snapshot = plan.festival_undo as FestivalUndoSnapshot | undefined;
  if (!snapshot || !snapshot.before || typeof snapshot.before !== 'object') {
    throw new FestivalProposalError(
      'no_undo',
      'No festival change is available to undo on this trip.',
      409,
    );
  }
  return structuredClone(snapshot.before);
}
