import type { Festival, ItineraryDay, TripPlan } from "../../services/contracts";
import {
  DEFAULT_ACCESS_EVIDENCE,
  resolveFestivalGuide,
  type AccessEvidence,
  type FestivalOccurrenceRecord,
  type OccurrenceVerificationStatus,
  type ResolvedFestivalGuide,
} from "./festivalGuideData";

export type TravellerChoice =
  | "include_celebration"
  | "avoid_affected_areas"
  | "keep_current_plan";

export interface VisitStopInput {
  id: string | null;
  name: string;
  date: string;
  city?: string | null;
  locked?: boolean;
}

export interface VisitWindowInput {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  city?: string | null;
  state?: string | null;
  tripId?: string | null;
  tripRevision?: string | null;
  stops?: VisitStopInput[];
}

export interface CalendarProposalOccurrence {
  status: OccurrenceVerificationStatus;
  startDate: string | null;
  endDate: string | null;
  alternateStartDate: string | null;
  alternateEndDate: string | null;
  month: number | null;
  durationDays: number | null;
  sources: string[];
  freshness: string | null;
  uncertaintyNote: string | null;
}

export interface CalendarProposalLocality {
  scope: "city" | "state" | "national";
  city: string | null;
  state: string | null;
  venues: string[];
  isStatewideOrNational: boolean;
}

export type OverlapKind =
  | "exact_dates"
  | "multi_day_overlap"
  | "boundary_day"
  | "seasonal_month_overlap"
  | "none";

export interface OverlapAnalysis {
  matchesLocation: boolean;
  matchesDates: boolean;
  overlapKind: OverlapKind;
  overlapDates: string[];
  reason: string;
}

export interface ExplainedAlternative {
  title: string;
  reason: string;
  timing?: string;
}

export interface BeforeAfterPreview {
  before: string[];
  after: string[];
  alternatives: ExplainedAlternative[];
  summary: string;
  warnings: string[];
}

/**
 * D07 Calendar proposal handoff contract (AAROH_DISCOVERY_PLAN.md).
 * D07 produces advice and previews; D15 validates and applies accepted changes.
 */
export interface CalendarProposal {
  contractVersion: "d07-calendar-proposal-v1";
  eventId: string;
  eventName: string;
  occurrence: CalendarProposalOccurrence;
  locality: CalendarProposalLocality;
  start: string | null;
  end: string | null;
  overlap: OverlapAnalysis;
  affectedStopIds: string[];
  affectedStopNames: string[];
  accessEvidence: AccessEvidence;
  travellerChoice: TravellerChoice;
  tripRevision: string | null;
  beforeAfterPreview: BeforeAfterPreview;
}

export interface ProposalOptions {
  /** Optional explicit occurrence override (e.g. from verified feed or test). */
  occurrenceOverride?: FestivalOccurrenceRecord | null;
  /** Optional confirmed access notice; never inferred from a celebration. */
  accessEvidenceOverride?: AccessEvidence | null;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses strict YYYY-MM-DD into a UTC Date, returning null for invalid calendar dates. */
export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function compareIsoDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Enumerates inclusive YYYY-MM-DD dates between start and end (capped at 120 days). */
export function enumerateIsoDates(start: string, end: string, maxDays = 120): string[] {
  const s = parseIsoDate(start);
  const e = parseIsoDate(end);
  if (!s || !e || s.getTime() > e.getTime()) return [];
  const out: string[] = [];
  const cur = new Date(s.getTime());
  while (cur.getTime() <= e.getTime() && out.length < maxDays) {
    out.push(formatIsoDate(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function monthsInRange(start: string, end: string): number[] {
  const dates = enumerateIsoDates(start, end, 366);
  const months = new Set<number>();
  for (const d of dates) months.add(Number(d.slice(5, 7)));
  return [...months];
}

export function computeDateRangeOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): { overlaps: boolean; overlapDates: string[]; isBoundaryOnly: boolean } {
  const startA = parseIsoDate(aStart);
  const endA = parseIsoDate(aEnd);
  const startB = parseIsoDate(bStart);
  const endB = parseIsoDate(bEnd);
  if (!startA || !endA || !startB || !endB) {
    return { overlaps: false, overlapDates: [], isBoundaryOnly: false };
  }
  if (startA > endA || startB > endB) {
    return { overlaps: false, overlapDates: [], isBoundaryOnly: false };
  }
  const overlapStart = startA > startB ? aStart : bStart;
  const overlapEnd = endA < endB ? aEnd : bEnd;
  if (compareIsoDates(overlapStart, overlapEnd) > 0) {
    return { overlaps: false, overlapDates: [], isBoundaryOnly: false };
  }
  const overlapDates = enumerateIsoDates(overlapStart, overlapEnd);
  const isBoundaryOnly =
    overlapDates.length === 1 &&
    (aEnd === bStart || aStart === bEnd);
  return { overlaps: true, overlapDates, isBoundaryOnly };
}

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * Extracts a VisitWindowInput from an existing TripPlan (active or saved),
 * preserving real stop IDs and trip revision metadata for D15 handoff.
 */
export function visitWindowFromTrip(
  plan: TripPlan,
  stateHint?: string | null
): VisitWindowInput {
  const stops: VisitStopInput[] = [];
  for (const day of plan.itinerary?.days ?? []) {
    collectDayStops(day, stops);
  }
  const revisionParts = [
    plan.saved_trip_id ?? plan.trip_id,
    `e${plan.meta?.edit_count ?? 0}`,
    plan.meta?.last_edited_at ?? plan.meta?.generated_at ?? "",
  ].filter(Boolean);

  return {
    startDate: plan.start_date,
    endDate: plan.end_date,
    city: plan.destination,
    state: stateHint ?? null,
    tripId: plan.saved_trip_id ?? plan.trip_id,
    tripRevision: revisionParts.join(":"),
    stops,
  };
}

function collectDayStops(day: ItineraryDay, out: VisitStopInput[]) {
  if (day.stops?.length) {
    for (const stop of day.stops) {
      out.push({
        id: stop.place_id ?? null,
        name: stop.name,
        date: day.date,
        city: day.city ?? null,
        locked: stop.locked,
      });
    }
    return;
  }
  for (const placeName of day.places ?? []) {
    out.push({
      id: null,
      name: placeName,
      date: day.date,
      city: day.city ?? null,
    });
  }
}

/**
 * Checks whether a festival's locality applies to the traveller's visit city/state.
 * Prevents unrelated cities (e.g. Jaipur during Kerala's Onam) from showing false impact.
 */
export function matchesVisitLocation(
  guide: ResolvedFestivalGuide,
  visit: Pick<VisitWindowInput, "city" | "state" | "stops">
): { matches: boolean; matchedVenueCities: string[]; reason: string } {
  const visitCity = norm(visit.city);
  const visitState = norm(visit.state);
  const stopCities = new Set(
    (visit.stops ?? []).map((s) => norm(s.city)).filter(Boolean)
  );
  if (visitCity) stopCities.add(visitCity);

  // If the user didn't enter any city or state, treat location as open/unspecified.
  if (!visitCity && !visitState && stopCities.size === 0) {
    return {
      matches: true,
      matchedVenueCities: [],
      reason: "No destination filter entered — evaluating by dates only.",
    };
  }

  const venueCities = guide.venues.map((v) => v.city);
  const matchedVenueCities = venueCities.filter((vc) => {
    const nvc = norm(vc);
    return (
      (visitCity && (visitCity.includes(nvc) || nvc.includes(visitCity))) ||
      [...stopCities].some((sc) => sc.includes(nvc) || nvc.includes(sc))
    );
  });

  if (matchedVenueCities.length > 0) {
    return {
      matches: true,
      matchedVenueCities,
      reason: `Direct city match with ${matchedVenueCities.join(", ")}.`,
    };
  }

  const festivalState = norm(guide.festival.stateName);
  if (guide.festival.isNational) {
    return {
      matches: true,
      matchedVenueCities: [],
      reason: "Pan-India celebration; local observance varies by city.",
    };
  }

  if (festivalState && visitState && festivalState === visitState) {
    return {
      matches: true,
      matchedVenueCities: [],
      reason:
        guide.localityScope === "city" && venueCities.length > 0
          ? `Same state (${guide.festival.stateName}), though main venues are in ${venueCities.join(", ")}.`
          : `Statewide match in ${guide.festival.stateName}.`,
    };
  }

  // City-only visit string might actually contain the state name (e.g. "Kerala")
  if (festivalState && visitCity && visitCity.includes(festivalState)) {
    return {
      matches: true,
      matchedVenueCities: [],
      reason: `Destination includes ${guide.festival.stateName}.`,
    };
  }

  const expectedRegion =
    venueCities.length > 0
      ? `${venueCities.join(", ")}${guide.festival.stateName ? ` (${guide.festival.stateName})` : ""}`
      : guide.festival.stateName ?? "another region";
  const actualRegion = [visit.city, visit.state].filter(Boolean).join(", ");
  return {
    matches: false,
    matchedVenueCities: [],
    reason: `${guide.festival.name} is celebrated in ${expectedRegion}, outside your ${actualRegion} visit.`,
  };
}

function pickOccurrenceForWindow(
  occurrences: FestivalOccurrenceRecord[],
  visitStart: string,
  visitEnd: string
): FestivalOccurrenceRecord | null {
  if (!occurrences.length) return null;
  const startYear = Number(visitStart.slice(0, 4));
  const endYear = Number(visitEnd.slice(0, 4));

  // First prefer any occurrence whose primary or alternate range overlaps the window.
  for (const occ of occurrences) {
    if (computeDateRangeOverlap(visitStart, visitEnd, occ.startDate, occ.endDate).overlaps) {
      return occ;
    }
    if (
      occ.alternateRange &&
      computeDateRangeOverlap(
        visitStart,
        visitEnd,
        occ.alternateRange.startDate,
        occ.alternateRange.endDate
      ).overlaps
    ) {
      return occ;
    }
  }
  // Otherwise pick the occurrence closest to the visit year.
  return (
    occurrences.find((o) => o.year === startYear || o.year === endYear) ??
    occurrences[0]
  );
}

/**
 * Evaluates overlap and builds a complete CalendarProposal for one of the three
 * traveller choices: include_celebration, avoid_affected_areas, keep_current_plan.
 */
export function buildCalendarProposal(
  festival: Festival,
  visit: VisitWindowInput,
  choice: TravellerChoice,
  options: ProposalOptions = {}
): CalendarProposal {
  const guide = resolveFestivalGuide(festival);
  const accessEvidence: AccessEvidence =
    options.accessEvidenceOverride ?? guide.accessEvidence ?? DEFAULT_ACCESS_EVIDENCE;

  const validStart = parseIsoDate(visit.startDate);
  const validEnd = parseIsoDate(visit.endDate);
  const hasValidWindow =
    validStart !== null && validEnd !== null && validStart.getTime() <= validEnd.getTime();

  const chosenOccurrence =
    options.occurrenceOverride !== undefined
      ? options.occurrenceOverride
      : hasValidWindow
        ? pickOccurrenceForWindow(guide.occurrences, visit.startDate, visit.endDate)
        : guide.occurrences[0] ?? null;

  const loc = matchesVisitLocation(guide, visit);

  let occurrence: CalendarProposalOccurrence;
  let overlap: OverlapAnalysis;

  if (!hasValidWindow) {
    occurrence = buildOccurrenceContract(festival, guide, chosenOccurrence);
    overlap = {
      matchesLocation: loc.matches,
      matchesDates: false,
      overlapKind: "none",
      overlapDates: [],
      reason: "Enter a valid start and end date (YYYY-MM-DD) to check overlap.",
    };
  } else if (chosenOccurrence) {
    occurrence = buildOccurrenceContract(festival, guide, chosenOccurrence);
    const primary = computeDateRangeOverlap(
      visit.startDate,
      visit.endDate,
      chosenOccurrence.startDate,
      chosenOccurrence.endDate
    );
    const alt = chosenOccurrence.alternateRange
      ? computeDateRangeOverlap(
          visit.startDate,
          visit.endDate,
          chosenOccurrence.alternateRange.startDate,
          chosenOccurrence.alternateRange.endDate
        )
      : { overlaps: false, overlapDates: [], isBoundaryOnly: false };

    const mergedDates = [...new Set([...primary.overlapDates, ...alt.overlapDates])].sort(
      compareIsoDates
    );
    const matchesDates = mergedDates.length > 0;

    if (!loc.matches) {
      overlap = {
        matchesLocation: false,
        matchesDates,
        overlapKind: "none",
        overlapDates: [],
        reason: loc.reason,
      };
    } else if (!matchesDates) {
      overlap = {
        matchesLocation: true,
        matchesDates: false,
        overlapKind: "none",
        overlapDates: [],
        reason: `No date overlap with ${chosenOccurrence.startDate} to ${chosenOccurrence.endDate}.`,
      };
    } else {
      const boundaryOnly =
        mergedDates.length === 1 &&
        (primary.isBoundaryOnly || (!primary.overlaps && alt.isBoundaryOnly));
      const kind: OverlapKind = boundaryOnly
        ? "boundary_day"
        : mergedDates.length > 1
          ? "multi_day_overlap"
          : "exact_dates";
      overlap = {
        matchesLocation: true,
        matchesDates: true,
        overlapKind: kind,
        overlapDates: mergedDates,
        reason:
          kind === "boundary_day"
            ? `Touches your visit on boundary date ${mergedDates[0]}.`
            : kind === "multi_day_overlap"
              ? `Overlaps ${mergedDates.length} days of your visit (${mergedDates[0]} to ${mergedDates[mergedDates.length - 1]}).`
              : `Overlaps your visit on ${mergedDates[0]}.`,
      };
    }
  } else {
    // Seasonal month only — never fabricate exact dates.
    occurrence = buildOccurrenceContract(festival, guide, null);
    const visitMonths = monthsInRange(visit.startDate, visit.endDate);
    const monthMatches = festival.month != null && visitMonths.includes(festival.month);
    if (!loc.matches) {
      overlap = {
        matchesLocation: false,
        matchesDates: monthMatches,
        overlapKind: "none",
        overlapDates: [],
        reason: loc.reason,
      };
    } else if (monthMatches) {
      const matchingDays = enumerateIsoDates(visit.startDate, visit.endDate).filter(
        (d) => Number(d.slice(5, 7)) === festival.month
      );
      overlap = {
        matchesLocation: true,
        matchesDates: true,
        overlapKind: "seasonal_month_overlap",
        overlapDates: matchingDays,
        reason:
          "Your visit falls in the festival's usual month, but exact dates are unconfirmed.",
      };
    } else {
      overlap = {
        matchesLocation: true,
        matchesDates: false,
        overlapKind: "none",
        overlapDates: [],
        reason: "Your visit dates fall outside this festival's usual month.",
      };
    }
  }

  // Match real affected stops on overlapping dates (never fabricate stop IDs).
  const overlapDateSet = new Set(overlap.overlapDates);
  const affectedStops =
    overlap.overlapKind === "none"
      ? []
      : (visit.stops ?? []).filter((stop) => overlapDateSet.has(stop.date));
  const affectedStopIds = [
    ...new Set(affectedStops.map((s) => s.id).filter((id): id is string => Boolean(id))),
  ];
  const affectedStopNames = [...new Set(affectedStops.map((s) => s.name))];

  const locality: CalendarProposalLocality = {
    scope: guide.localityScope,
    city: guide.venues[0]?.city ?? (loc.matchedVenueCities[0] ?? null),
    state: festival.stateName ?? guide.venues[0]?.state ?? null,
    venues: guide.venues.map((v) => `${v.name} (${v.city})`),
    isStatewideOrNational: guide.localityScope !== "city",
  };

  const beforeAfterPreview = buildBeforeAfterPreview({
    festival,
    guide,
    visit,
    occurrence,
    locality,
    overlap,
    affectedStopNames,
    accessEvidence,
    choice,
  });

  return {
    contractVersion: "d07-calendar-proposal-v1",
    eventId: festival.id,
    eventName: festival.name,
    occurrence,
    locality,
    start: occurrence.startDate,
    end: occurrence.endDate,
    overlap,
    affectedStopIds,
    affectedStopNames,
    accessEvidence,
    travellerChoice: choice,
    tripRevision: visit.tripRevision ?? null,
    beforeAfterPreview,
  };
}

function buildOccurrenceContract(
  festival: Festival,
  guide: ResolvedFestivalGuide,
  occ: FestivalOccurrenceRecord | null
): CalendarProposalOccurrence {
  if (!occ) {
    return {
      status: "seasonal_month_only",
      startDate: null,
      endDate: null,
      alternateStartDate: null,
      alternateEndDate: null,
      month: festival.month,
      durationDays: festival.durationDays,
      sources: guide.sources,
      freshness: guide.freshness,
      uncertaintyNote:
        "Exact dates are unconfirmed (seasonal month only). Confirm with local organisers before changing bookings.",
    };
  }
  return {
    status: occ.status,
    startDate: occ.startDate,
    endDate: occ.endDate,
    alternateStartDate: occ.alternateRange?.startDate ?? null,
    alternateEndDate: occ.alternateRange?.endDate ?? null,
    month: festival.month,
    durationDays: festival.durationDays,
    sources: occ.sources.length ? occ.sources : guide.sources,
    freshness: occ.freshness ?? guide.freshness,
    uncertaintyNote: occ.uncertaintyNote ?? null,
  };
}

function buildBeforeAfterPreview(params: {
  festival: Festival;
  guide: ResolvedFestivalGuide;
  visit: VisitWindowInput;
  occurrence: CalendarProposalOccurrence;
  locality: CalendarProposalLocality;
  overlap: OverlapAnalysis;
  affectedStopNames: string[];
  accessEvidence: AccessEvidence;
  choice: TravellerChoice;
}): BeforeAfterPreview {
  const {
    festival,
    guide,
    visit,
    occurrence,
    locality,
    overlap,
    affectedStopNames,
    accessEvidence,
    choice,
  } = params;

  const warnings: string[] = [];
  if (occurrence.status === "unconfirmed_lunar") {
    warnings.push(
      occurrence.uncertaintyNote ??
        "Lunar calendar dates are estimates and can shift by a day locally."
    );
  } else if (occurrence.status === "conflicting_sources") {
    warnings.push(
      `Conflicting date sources: ${occurrence.startDate}–${occurrence.endDate}` +
        (occurrence.alternateStartDate
          ? ` vs ${occurrence.alternateStartDate}–${occurrence.alternateEndDate}. `
          : ". ") +
        (occurrence.uncertaintyNote ?? "Confirm locally before adjusting fixed bookings.")
    );
  } else if (occurrence.status === "seasonal_month_only") {
    warnings.push(
      "Only the seasonal month is cataloged; exact dates are unconfirmed."
    );
  }

  if (locality.isStatewideOrNational && overlap.overlapKind !== "none") {
    warnings.push(
      locality.scope === "national"
        ? "Pan-India festival: public events and crowd levels vary significantly by city."
        : `Statewide festival in ${locality.state ?? "the region"}: check whether celebrations are active in ${visit.city ?? "your exact stop"}.`
    );
  }

  if (accessEvidence.status === "confirmed_change") {
    warnings.push(`Confirmed access notice: ${accessEvidence.summary}`);
  } else {
    warnings.push(
      "No confirmed closures on file — do not assume monuments or roads are closed solely because of the celebration."
    );
  }

  const windowLabel =
    visit.startDate && visit.endDate
      ? `${visit.startDate} to ${visit.endDate}${visit.city ? ` in ${visit.city}` : ""}`
      : "Current visit window";

  const before: string[] = [
    `Visit window: ${windowLabel}`,
    affectedStopNames.length
      ? `Scheduled stops on overlapping days: ${affectedStopNames.join(", ")}`
      : overlap.overlapKind === "none"
        ? "No overlapping stops identified for this festival."
        : "No individual stops listed on overlapping dates yet.",
  ];

  // Unrelated city or non-overlapping dates
  if (overlap.overlapKind === "none") {
    return {
      before,
      after: [
        `No itinerary change needed — ${overlap.reason}`,
        "Your existing stops and timings remain untouched.",
      ],
      alternatives: [
        {
          title: "Save a reminder for future travel",
          reason: `Track ${festival.name} if you plan a later trip to ${locality.state ?? "this region"}.`,
        },
      ],
      summary: `${festival.name} does not overlap your current visit (${overlap.reason})`,
      warnings,
    };
  }

  const primaryVenue = guide.venues[0]?.name ?? `${festival.name} celebration area`;
  const regionalFoodHint = guide.regionalFoods.length
    ? `Try regional festive dishes such as ${guide.regionalFoods.slice(0, 2).join(" and ")}.`
    : "Ask locally for seasonal festive dishes and community events.";

  if (choice === "include_celebration") {
    const firstDay = overlap.overlapDates[0];
    return {
      before,
      after: [
        `Reserve a flexible cultural window on ${firstDay} to experience ${festival.name}.`,
        affectedStopNames.length
          ? `Keep existing stops (${affectedStopNames.join(", ")}) by moving flexible visits earlier in the day and adding transit buffer.`
          : `Pair ${primaryVenue} with nearby walkable sights so you avoid cross-city rush.`,
        regionalFoodHint,
      ],
      alternatives: [
        {
          title: `Morning visit near ${primaryVenue}`,
          reason: "Earlier hours typically offer calmer photography and shorter queues before evening processions.",
          timing: "08:00–11:00",
        },
        {
          title: "Evening cultural viewing with buffer",
          reason: "Experience lights, music, or processions on foot without tight onward transfers.",
          timing: "17:30–20:30",
        },
      ],
      summary: `Preview: include ${festival.name} on ${overlap.overlapDates.join(", ")} while keeping existing stops intact.`,
      warnings,
    };
  }

  if (choice === "avoid_affected_areas") {
    const areaNote =
      accessEvidence.status === "confirmed_change" && accessEvidence.affectedAreas.length
        ? accessEvidence.affectedAreas.join(", ")
        : primaryVenue;
    return {
      before,
      after: [
        `Shift stops near ${areaNote} to quieter morning hours or non-overlapping days.`,
        affectedStopNames.length
          ? `Review ${affectedStopNames.join(", ")} for extra transit time without assuming any unconfirmed closure.`
          : "Choose museums, gardens, or neighbourhoods away from main procession corridors.",
        "Confirm actual road or monument access locally on the morning of travel.",
      ],
      alternatives: [
        {
          title: "Early-morning heritage slot",
          reason: "Complete popular sights near central bazaars before afternoon crowd build-up.",
          timing: "07:30–10:30",
        },
        {
          title: "Quieter neighbourhood or indoor museum swap",
          reason: "Reduces transit friction while keeping your day productive if street processions slow traffic.",
          timing: "Afternoon",
        },
      ],
      summary: `Preview: route around peak ${festival.name} hubs on ${overlap.overlapDates.join(", ")} without assuming unconfirmed closures.`,
      warnings,
    };
  }

  // keep_current_plan
  return {
    before,
    after: [
      "Keep all scheduled stops, dates, and order unchanged.",
      `Note ${festival.name} (${overlap.reason}) as background travel context and add 20–30 minutes of transit buffer if passing central venues.`,
    ],
    alternatives: [
      {
        title: "Keep current itinerary + set a reminder",
        reason: "Stay aware of local timings closer to departure without altering bookings now.",
      },
    ],
    summary: `Preview: keep your current plan unchanged during ${festival.name}.`,
    warnings,
  };
}
