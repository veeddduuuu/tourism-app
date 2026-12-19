import { checkItinerary, dayStops, reviseDay, stopKey, type DayStop } from "@aaroh/shared";
import type {
  AcceptedFestivalRecord,
  CalendarProposal,
  FestivalChoice,
  FestivalOverlayItem,
  FestivalUndoSnapshot,
  ItineraryDay,
  TripPlan,
} from "../services/contracts";

export type CalendarProposalErrorCode =
  | "duplicate_proposal"
  | "stale_revision"
  | "no_overlap"
  | "locked_stop_conflict"
  | "budget_conflict"
  | "invalid_plan"
  | "no_undo";

export class CalendarProposalError extends Error {
  readonly code: CalendarProposalErrorCode;

  constructor(code: CalendarProposalErrorCode, message: string) {
    super(message);
    this.name = "CalendarProposalError";
    this.code = code;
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

export interface CalendarProposalPreview {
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
  conflicts: Array<{ code: CalendarProposalErrorCode; message: string }>;
  canApply: boolean;
  nextPlan: TripPlan;
}

export interface ProposalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PENDING_PREFIX = "aaroh.calendar-proposal.v1.";

/** Deterministic cross-runtime 64-bit FNV-1a hex digest (matches backend festivalProposal.ts). */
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
    "rev-" +
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

export function computeTripRevision(plan: TripPlan): string {
  const days = plan.itinerary?.days ?? [];
  const accepted = (plan.accepted_festivals ?? [])
    .map((item) => [item.proposalId, item.eventId, item.choice, item.start, item.end])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));

  const canonical = JSON.stringify({
    tripId: String(plan.trip_id ?? ""),
    days: days.map((day) => ({
      date: day.date,
      city: day.city ?? "",
      stops: dayStops(day).map((stop) => [stopKey(stop), Boolean(stop.locked)]),
      morning: day.morning ?? "",
      afternoon: day.afternoon ?? "",
      evening: day.evening ?? "",
      estimated_cost: Number(day.estimated_cost ?? 0),
      weather_note: day.weather_note ?? "",
    })),
    budgetTotal: Number(plan.budget?.total ?? 0),
    accepted,
  });

  return fnvDigest(canonical);
}

export function choiceLabel(choice: FestivalChoice): string {
  if (choice === "include_celebration") return "Include celebration";
  if (choice === "avoid_affected_areas") return "Avoid affected areas";
  return "Keep current plan";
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

/**
 * Build a truthful CalendarProposal from a seasonal `festival_overlay` entry on a trip.
 * Because `festival_overlay` is month-level only, occurrence is explicitly marked unconfirmed
 * and access evidence is unconfirmed so no closure is ever fabricated.
 */
export function buildProposalFromFestivalOverlay(
  plan: TripPlan,
  item: FestivalOverlayItem,
  choice: FestivalChoice,
): CalendarProposal {
  const matchingDays = plan.itinerary.days.filter(
    (day) => item.month != null && Number(day.date.slice(5, 7)) === item.month,
  );
  const start = matchingDays[0]?.date ?? plan.start_date;
  const end = matchingDays[matchingDays.length - 1]?.date ?? plan.end_date;
  const scope = item.national ? "national" : item.state ? "state" : "city";

  return {
    proposalId: `overlay-${item.id}-${start}-${end}-${choice}`,
    eventId: item.id,
    eventName: item.name,
    occurrence: {
      verified: false,
      startDate: start,
      endDate: end,
      label: item.month ? `Seasonal month match (month ${item.month})` : "Seasonal match",
      uncertain: true,
    },
    source: {
      label: item.source?.trim() || "Aaroh festival catalog (month-level)",
    },
    locality: {
      city: scope === "city" ? plan.destination : undefined,
      state: item.state ?? undefined,
      scope,
    },
    start,
    end,
    affectedStopIds: [],
    accessEvidence: {
      status: "unconfirmed",
      summary: "Seasonal listing only. Confirm local dates, timings and crowd access before departure.",
    },
    choice,
    tripRevision: computeTripRevision(plan),
    alternatives: [],
  };
}

export function previewCalendarProposal(
  plan: TripPlan,
  proposal: CalendarProposal,
  cap?: number,
): CalendarProposalPreview {
  const days = plan.itinerary?.days;
  if (!days?.length || !plan.budget) {
    throw new CalendarProposalError("invalid_plan", "Trip plan is missing itinerary days or budget.");
  }

  const currentRevision = computeTripRevision(plan);
  const conflicts: Array<{ code: CalendarProposalErrorCode; message: string }> = [];
  const warnings: string[] = [];

  const accepted = plan.accepted_festivals ?? [];
  const duplicate = accepted.find(
    (entry) =>
      entry.proposalId === proposal.proposalId ||
      (entry.eventId === proposal.eventId &&
        entry.start === proposal.start &&
        entry.end === proposal.end),
  );
  if (duplicate) {
    conflicts.push({
      code: "duplicate_proposal",
      message: `${proposal.eventName} has already been applied to this trip (${choiceLabel(duplicate.choice)}). Undo the earlier decision before applying another.`,
    });
  }

  if (proposal.tripRevision !== currentRevision) {
    conflicts.push({
      code: "stale_revision",
      message: "This trip changed after the festival preview was generated. Refresh the preview before applying.",
    });
  }

  const overlappingDays = days
    .map((day, index) => ({ day, index }))
    .filter(({ day }) => day.date >= proposal.start && day.date <= proposal.end)
    .map(({ index }) => index);

  if (overlappingDays.length === 0) {
    conflicts.push({
      code: "no_overlap",
      message: `${proposal.eventName} (${proposal.start} to ${proposal.end}) does not overlap this trip's dates.`,
    });
  }

  if (!proposal.occurrence.verified || proposal.occurrence.uncertain) {
    warnings.push(
      `Dates for ${proposal.eventName} are not independently confirmed (${proposal.source.label}). Confirm local dates before changing bookings.`,
    );
  }

  if (proposal.locality.scope !== "city") {
    warnings.push(
      `${proposal.eventName} has ${proposal.locality.scope} scope. Confirm whether venues in ${plan.destination} are affected.`,
    );
  }

  if (proposal.accessEvidence.status !== "confirmed") {
    warnings.push(
      "Access changes are unconfirmed; no monument closure is inferred from the festival listing.",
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

    const advisoryPrefix = `Festival (${choiceLabel(proposal.choice)}): ${proposal.eventName}`;
    const noteText =
      proposal.accessEvidence.status === "confirmed"
        ? `${advisoryPrefix} — ${proposal.accessEvidence.summary}`
        : `${advisoryPrefix} — ${proposal.accessEvidence.summary} (confirm locally)`;

    if (proposal.choice === "include_celebration") {
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? "", noteText);
      if (affectedStops.length > 0 && proposal.accessEvidence.status === "confirmed") {
        warnings.push(
          `Day ${dayIndex + 1}: ${affectedStops.map((s) => s.name).join(", ")} may have crowd or timing changes during ${proposal.eventName}.`,
        );
      }
    } else if (proposal.choice === "avoid_affected_areas") {
      if (proposal.accessEvidence.status === "confirmed" && affectedStops.length > 0) {
        const lockedAffected = affectedStops.filter((stop) => stop.locked);
        if (lockedAffected.length > 0) {
          conflicts.push({
            code: "locked_stop_conflict",
            message: `Day ${dayIndex + 1}: unlock ${lockedAffected.map((s) => s.name).join(", ")} before avoiding affected stops, or choose Keep current plan.`,
          });
        } else {
          const remaining = currentStops.filter((stop) => !matchesAffectedStop(stop, affectedSet));
          const replacements: DayStop[] = [];
          for (const alt of proposal.alternatives ?? []) {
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
            const lockedShifted = currentStops.some((stop, idx) => {
              if (!stop.locked) return false;
              const nextStop = nextStops[idx];
              return !nextStop || stopKey(nextStop) !== stopKey(stop);
            });
            if (lockedShifted) {
              preservesStopOrder = false;
              conflicts.push({
                code: "locked_stop_conflict",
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
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? "", noteText);
    } else {
      updatedDay.weather_note = appendAdvisoryNote(updatedDay.weather_note ?? "", noteText);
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

  const budgetCap = cap ?? plan.request?.budget?.amount;
  const baseChecks = checkItinerary(days, plan.budget.total, budgetCap).filter(
    (item) => item.status === "conflict",
  );
  const nextChecks = checkItinerary(nextDays, plan.budget.total, budgetCap).filter(
    (item) => item.status === "conflict",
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
    conflicts.push({ code: "budget_conflict", message: check.message });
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

  const nextPlan: TripPlan = {
    ...structuredClone(baseWithoutUndo),
    itinerary: {
      ...plan.itinerary,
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
      ...plan.meta,
      edit_count: (Number(plan.meta?.edit_count) || 0) + 1,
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

export function applyCalendarProposalLocal(
  plan: TripPlan,
  proposal: CalendarProposal,
  cap?: number,
): { plan: TripPlan; preview: CalendarProposalPreview } {
  const preview = previewCalendarProposal(plan, proposal, cap);
  if (!preview.canApply) {
    const first = preview.conflicts[0];
    throw new CalendarProposalError(first.code, first.message);
  }
  return { plan: preview.nextPlan, preview };
}

export function undoCalendarProposalLocal(plan: TripPlan, expectedRevision?: string): TripPlan {
  const currentRevision = computeTripRevision(plan);
  if (expectedRevision && expectedRevision !== currentRevision) {
    throw new CalendarProposalError(
      "stale_revision",
      "This trip changed after the festival edit. Reload before undoing.",
    );
  }
  const snapshot = plan.festival_undo;
  if (!snapshot?.before?.itinerary?.days?.length) {
    throw new CalendarProposalError("no_undo", "No festival change is available to undo on this trip.");
  }
  return structuredClone(snapshot.before);
}

function defaultStorage(): ProposalStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function readPendingCalendarProposal(
  tripId: string,
  storage: ProposalStorage | null = defaultStorage(),
): CalendarProposal | null {
  if (!storage || !tripId) return null;
  try {
    const raw = storage.getItem(PENDING_PREFIX + tripId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CalendarProposal;
    if (
      !parsed ||
      typeof parsed.proposalId !== "string" ||
      typeof parsed.eventId !== "string" ||
      typeof parsed.eventName !== "string" ||
      typeof parsed.start !== "string" ||
      typeof parsed.end !== "string" ||
      typeof parsed.tripRevision !== "string"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writePendingCalendarProposal(
  tripId: string,
  proposal: CalendarProposal | null,
  storage: ProposalStorage | null = defaultStorage(),
): void {
  if (!storage || !tripId) return;
  try {
    if (proposal === null) storage.removeItem(PENDING_PREFIX + tripId);
    else storage.setItem(PENDING_PREFIX + tripId, JSON.stringify(proposal));
  } catch {
    // Non-critical if browser storage is restricted.
  }
}
