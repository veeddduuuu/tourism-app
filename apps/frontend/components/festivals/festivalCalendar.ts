import type { Festival } from "../../services/contracts";
import { resolveFestivalGuide, type ResolvedFestivalGuide } from "./festivalGuideData";
import {
  buildCalendarProposal,
  type OverlapKind,
  type VisitWindowInput,
} from "./festivalImpact";

export type CalendarViewMode = "month" | "agenda" | "city" | "state" | "trip";

export type LocalityMatchBadge = "city_venue" | "statewide" | "national";

export interface CalendarFestivalItem {
  festival: Festival;
  guide: ResolvedFestivalGuide;
  matchScope: LocalityMatchBadge;
  overlapKind: OverlapKind;
  overlapSummary: string | null;
  uncertaintyLabel: string | null;
}

export interface CalendarFilterOptions {
  mode: CalendarViewMode;
  month: number | null;
  state: string | null;
  city: string | null;
  cityState?: string | null;
  tripWindow?: VisitWindowInput | null;
  referenceMonth?: number;
}

/** Deduplicates identical festival name + region rows while keeping richer descriptions. */
export function dedupeFestivals(rows: Festival[]): Festival[] {
  const unique = new Map<string, Festival>();
  for (const festival of rows) {
    const key = `${festival.name.trim().toLowerCase()}|${festival.stateId ?? "national"}`;
    const prior = unique.get(key);
    if (!prior || (festival.description?.length ?? 0) > (prior.description?.length ?? 0)) {
      unique.set(key, festival);
    }
  }
  return [...unique.values()];
}

function byMonthThenName(a: Festival, b: Festival): number {
  return (a.month ?? 13) - (b.month ?? 13) || a.name.localeCompare(b.name);
}

/** Upcoming month distance from referenceMonth (1–12), wrapping Dec -> Jan. */
function upcomingMonthOrder(month: number | null, referenceMonth: number): number {
  if (month == null || month < 1 || month > 12) return 99;
  return (month - referenceMonth + 12) % 12;
}

function uncertaintySummary(guide: ResolvedFestivalGuide): string | null {
  const first = guide.occurrences[0];
  if (!first) return "Seasonal month only · exact dates unconfirmed";
  if (first.status === "conflicting_sources") {
    return "Conflicting date sources · confirm locally";
  }
  if (first.status === "unconfirmed_lunar") {
    return "Lunar date estimate · may vary by 1 day";
  }
  return null;
}

function localityBadgeFor(
  guide: ResolvedFestivalGuide,
  city?: string | null
): LocalityMatchBadge {
  const normCity = (city ?? "").trim().toLowerCase();
  if (
    normCity &&
    guide.venues.some((v) => v.city.trim().toLowerCase() === normCity)
  ) {
    return "city_venue";
  }
  if (guide.festival.isNational) return "national";
  if (guide.localityScope === "city" && !normCity) return "city_venue";
  return "statewide";
}

/**
 * Filters and sorts catalog festivals across all five D07 calendar views:
 * month, agenda, city, state, and trip-date.
 */
export function filterFestivalsForCalendar(
  rows: Festival[],
  opts: CalendarFilterOptions
): CalendarFestivalItem[] {
  const unique = dedupeFestivals(rows);
  const referenceMonth = opts.referenceMonth ?? new Date().getMonth() + 1;

  if (opts.mode === "trip") {
    if (!opts.tripWindow) return [];
    const results: CalendarFestivalItem[] = [];
    for (const festival of unique) {
      const proposal = buildCalendarProposal(
        festival,
        opts.tripWindow,
        "keep_current_plan"
      );
      if (proposal.overlap.overlapKind === "none") continue;
      const guide = resolveFestivalGuide(festival);
      results.push({
        festival,
        guide,
        matchScope: localityBadgeFor(guide, opts.tripWindow.city),
        overlapKind: proposal.overlap.overlapKind,
        overlapSummary: proposal.overlap.reason,
        uncertaintyLabel: uncertaintySummary(guide),
      });
    }
    const rank: Record<OverlapKind, number> = {
      exact_dates: 0,
      multi_day_overlap: 1,
      boundary_day: 2,
      seasonal_month_overlap: 3,
      none: 9,
    };
    const scopeRank: Record<LocalityMatchBadge, number> = {
      city_venue: 0,
      statewide: 1,
      national: 2,
    };
    return results.sort(
      (a, b) =>
        rank[a.overlapKind] - rank[b.overlapKind] ||
        scopeRank[a.matchScope] - scopeRank[b.matchScope] ||
        byMonthThenName(a.festival, b.festival)
    );
  }

  let filtered = unique;

  if (opts.mode === "month" && opts.month !== null) {
    filtered = filtered.filter((f) => f.month === opts.month);
  }

  if (opts.mode === "state" && opts.state) {
    const target = opts.state.trim().toLowerCase();
    filtered = filtered.filter(
      (f) => f.stateName?.trim().toLowerCase() === target || f.isNational
    );
  }

  if (opts.mode === "city" && opts.city) {
    const targetCity = opts.city.trim().toLowerCase();
    const targetState = opts.cityState?.trim().toLowerCase() ?? null;
    filtered = filtered.filter((f) => {
      const guide = resolveFestivalGuide(f);
      const venueHit = guide.venues.some(
        (v) => v.city.trim().toLowerCase() === targetCity
      );
      if (venueHit) return true;
      if (targetState && f.stateName?.trim().toLowerCase() === targetState) {
        return true;
      }
      return Boolean(f.isNational);
    });
  }

  const items: CalendarFestivalItem[] = filtered.map((festival) => {
    const guide = resolveFestivalGuide(festival);
    return {
      festival,
      guide,
      matchScope: localityBadgeFor(guide, opts.mode === "city" ? opts.city : null),
      overlapKind: "none",
      overlapSummary: null,
      uncertaintyLabel: uncertaintySummary(guide),
    };
  });

  if (opts.mode === "agenda") {
    return items.sort(
      (a, b) =>
        upcomingMonthOrder(a.festival.month, referenceMonth) -
          upcomingMonthOrder(b.festival.month, referenceMonth) ||
        a.festival.name.localeCompare(b.festival.name)
    );
  }

  if (opts.mode === "city" || opts.mode === "state") {
    const scopeRank: Record<LocalityMatchBadge, number> = {
      city_venue: 0,
      statewide: 1,
      national: 2,
    };
    return items.sort(
      (a, b) =>
        scopeRank[a.matchScope] - scopeRank[b.matchScope] ||
        byMonthThenName(a.festival, b.festival)
    );
  }

  return items.sort((a, b) => byMonthThenName(a.festival, b.festival));
}

export function matchScopeLabel(scope: LocalityMatchBadge, stateName?: string | null): string {
  if (scope === "city_venue") return "Local venue";
  if (scope === "national") return "Pan-India (varies by city)";
  return stateName ? `Statewide · ${stateName}` : "Statewide event";
}
