import type { SavedTrip, TripPlan } from "../services/contracts";
import type { ShowcaseFeature } from "../constants/showcase";
import type { TripPrefs } from "../stores/appStore";

export type HomeAction =
  | { kind: "active"; plan: TripPlan; savedId?: string }
  | { kind: "draft"; draft: TripPrefs }
  | { kind: "upcoming"; plan: TripPlan; daysUntil: number; savedId?: string }
  | { kind: "completed"; plan: TripPlan; savedId?: string }
  | { kind: "new" };

export interface FeatureIntro {
  id: string;
  title: string;
  summary: string;
  cta: string;
  route: ShowcaseFeature["route"];
}

export const CONTEXTUAL_FEATURE_INTROS: readonly Omit<FeatureIntro, "route">[] = [
  {
    id: "comparison",
    title: "Taj Mahal through time",
    summary: "Compare archival and present-day photographs of the monument side by side.",
    cta: "Compare photographs",
  },
  {
    id: "ask-bharat",
    title: "Ask Bharat",
    summary: "Get sourced cultural answers about regional festivals, folk traditions and etiquette.",
    cta: "Ask a question",
  },
  {
    id: "phrases",
    title: "Pocket phrasebook",
    summary: "Keep everyday Hindi travel phrases ready offline when signal drops.",
    cta: "Open phrasebook",
  },
  {
    id: "food",
    title: "Food & recipes",
    summary: "Browse regional Indian dishes with diet filters, origins and cooking steps.",
    cta: "Explore dishes",
  },
  {
    id: "history",
    title: "A Journey Through Time",
    summary: "Read sourced historical timelines and stories organised by era.",
    cta: "Browse eras",
  },
  {
    id: "festivals",
    title: "Festival calendar",
    summary: "See regional celebrations by month and check dates around your travel plans.",
    cta: "View calendar",
  },
  {
    id: "wardrobe",
    title: "Threads of India",
    summary: "Preview regional Indian garments, weaves and colour patterns.",
    cta: "Explore textiles",
  },
  {
    id: "outings",
    title: "Short outings & moods",
    summary: "Find practical two-hour, half-day or weekend outings matched to your mood and budget.",
    cta: "Plan a short outing",
  },
  {
    id: "trails",
    title: "Aaroh Trails",
    summary: "Follow sourced heritage, food, cinema, textile and market walks stop by stop.",
    cta: "Browse trails",
  },
];

export function daysUntilDate(targetDate: string, today: string): number {
  const targetMs = Date.parse(`${targetDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(targetMs) || !Number.isFinite(todayMs)) return 0;
  return Math.round((targetMs - todayMs) / 86_400_000);
}

export function countdownLabel(daysUntil: number, startDate: string): string {
  if (daysUntil <= 0) return `Starts ${startDate}`;
  if (daysUntil === 1) return `Starts tomorrow · ${startDate}`;
  return `Starts in ${daysUntil} days · ${startDate}`;
}

export function homeAction(
  plan: TripPlan | null,
  draft: TripPrefs | null,
  today: string,
  tracking: boolean,
  ended = false,
  savedId?: string,
): HomeAction {
  if (plan && !ended && (tracking || (plan.start_date <= today && today <= plan.end_date))) {
    return { kind: "active", plan, savedId: savedId ?? plan.saved_trip_id ?? undefined };
  }
  if (draft) return { kind: "draft", draft };
  if (plan && !ended && plan.start_date > today) {
    return {
      kind: "upcoming",
      plan,
      daysUntil: daysUntilDate(plan.start_date, today),
      savedId: savedId ?? plan.saved_trip_id ?? undefined,
    };
  }
  if (plan && (ended || plan.end_date < today)) {
    return { kind: "completed", plan, savedId: savedId ?? plan.saved_trip_id ?? undefined };
  }
  return { kind: "new" };
}

export function selectHomeTrip(
  activePlan: TripPlan | null,
  historyRows: readonly SavedTrip[] | undefined,
  today: string,
  trackingTripId: string | null,
  endedTripId: string | null,
): { plan: TripPlan | null; savedId?: string; tracking: boolean; ended: boolean } {
  const rows = (historyRows ?? []).filter((row): row is SavedTrip & { generatedItinerary: TripPlan } =>
    Boolean(row.generatedItinerary?.trip_id),
  );
  const confirmedActive = activePlan?.saved_trip_id
    ? rows.find((row) => row.id === activePlan.saved_trip_id)
      ? activePlan
      : null
    : activePlan;

  const isTracking = (trip: TripPlan | null) =>
    Boolean(trip && trackingTripId === trip.trip_id && endedTripId !== trip.trip_id);
  const isEnded = (trip: TripPlan | null) =>
    Boolean(trip && endedTripId === trip.trip_id);

  if (
    confirmedActive &&
    !isEnded(confirmedActive) &&
    (isTracking(confirmedActive) || (confirmedActive.start_date <= today && today <= confirmedActive.end_date))
  ) {
    return {
      plan: confirmedActive,
      savedId: confirmedActive.saved_trip_id ?? undefined,
      tracking: isTracking(confirmedActive),
      ended: false,
    };
  }

  const activeRow = rows.find(
    (row) =>
      row.generatedItinerary.trip_id !== endedTripId &&
      row.generatedItinerary.start_date <= today &&
      today <= row.generatedItinerary.end_date,
  );
  if (activeRow) {
    return {
      plan: activeRow.generatedItinerary,
      savedId: activeRow.id,
      tracking: isTracking(activeRow.generatedItinerary),
      ended: false,
    };
  }

  if (confirmedActive) {
    return {
      plan: confirmedActive,
      savedId: confirmedActive.saved_trip_id ?? undefined,
      tracking: isTracking(confirmedActive),
      ended: isEnded(confirmedActive),
    };
  }

  const upcomingRow = [...rows]
    .filter((row) => row.generatedItinerary.trip_id !== endedTripId && row.generatedItinerary.start_date > today)
    .sort((a, b) => a.generatedItinerary.start_date.localeCompare(b.generatedItinerary.start_date))[0];
  if (upcomingRow) {
    return {
      plan: upcomingRow.generatedItinerary,
      savedId: upcomingRow.id,
      tracking: false,
      ended: false,
    };
  }

  const completedRow = [...rows]
    .filter((row) => row.generatedItinerary.trip_id === endedTripId || row.generatedItinerary.end_date < today)
    .sort((a, b) => b.generatedItinerary.end_date.localeCompare(a.generatedItinerary.end_date))[0];
  if (completedRow) {
    return {
      plan: completedRow.generatedItinerary,
      savedId: completedRow.id,
      tracking: false,
      ended: completedRow.generatedItinerary.trip_id === endedTripId,
    };
  }

  return { plan: null, tracking: false, ended: false };
}

export function rotatingFeatureIntro(
  features: readonly ShowcaseFeature[],
  today: string,
  isWeb: boolean,
): FeatureIntro | null {
  const byId = new Map(
    features
      .filter((item) => !item.internal && (!item.webOnly || isWeb))
      .map((item) => [item.id, item]),
  );
  const available: FeatureIntro[] = CONTEXTUAL_FEATURE_INTROS.flatMap((intro) => {
    const match = byId.get(intro.id);
    return match ? [{ ...intro, route: match.route }] : [];
  });
  if (!available.length) return null;
  const day = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000);
  const index = Number.isFinite(day) ? ((day % available.length) + available.length) % available.length : 0;
  return available[index];
}

export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      const key = trimmed.toLowerCase();
      if (trimmed.length < 2 || trimmed.length > 200 || seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
      if (out.length >= 5) break;
    }
    return out;
  } catch {
    return [];
  }
}
