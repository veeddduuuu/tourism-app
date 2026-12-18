import { dayStops, distanceKm, validCoordinates } from "@aaroh/shared";
import type { ItineraryDay, Place, TripPlan } from "../services/contracts";
function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function clockTime(value: number) {
  return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

// Only infer hours from unambiguous daily ranges. Keep complex hours visible for manual review.
function visitWindow(hours: string | null | undefined, date: string) {
  const weekday = new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  const closure = new RegExp("\\bclosed (?:on )?" + weekday + "s?\\b|\\b" + weekday + "s? closed\\b", "i");
  if (hours && closure.test(hours)) return { closed: true } as const;
  const match = hours
    ?.trim()
    .match(/^(?:daily[:,]?\s*)?([01]?\d|2[0-3]):([0-5]\d)\s*(?:-|–|to)\s*([01]?\d|2[0-3]):([0-5]\d)$/i);
  if (!match) return;
  const open = minutes(match[1] + ":" + match[2]);
  const close = minutes(match[3] + ":" + match[4]);
  if (close > open) return { closed: false, open, close } as const;
}

export type Timing = { revision: string; from: number; completed: string[] };
export function timingRevision(plan: TripPlan, day: ItineraryDay) {
  return JSON.stringify([plan.trip_id, day.date, dayStops(day), plan.request, plan.budget.total]);
}

export function schedule(plan: TripPlan, day: ItineraryDay, catalog: Map<string, Place>, timing?: Timing) {
  const update = timing && timing.revision === timingRevision(plan, day) ? timing : undefined;
  return baseSchedule(plan, day, catalog, update, update ? baseSchedule(plan, day, catalog) : undefined);
}
interface Row {
  stop: ReturnType<typeof dayStops>[number];
  place?: Place;
  point?: { lat: number; lng: number };
  duration: number;
  km?: number;
  conflict?: string;
  transfer: number;
  breakTime: number;
  start: number | null;
}
function baseSchedule(
  plan: TripPlan,
  day: ItineraryDay,
  catalog: Map<string, Place>,
  update?: Timing,
  baseline?: Row[],
): Row[] {
  const prefs = plan.request?.preferences;
  const constraints = prefs?.constraints;
  const arrival = day.date === plan.start_date && constraints?.arrival;
  const departure = day.date === plan.end_date && constraints?.departure;
  let cursor = Math.max(
    update?.from ?? 0,
    prefs?.pace === "relaxed" ? 600 : 540,
    arrival ? minutes(arrival) + 60 : 0,
  );
  const finish = Math.min(1200, departure ? minutes(departure) - 90 : 1200);
  let previous: { lat: number; lng: number } | undefined;
  let lunch = cursor >= 840;
  let scheduled = false;

  return dayStops(day).map((stop, i) => {
    if (baseline && update?.completed.includes(stop.name)) {
      previous = baseline[i].point;
      scheduled = true;
      return baseline[i];
    }
    const place = stop.place_id ? catalog.get(stop.place_id) : undefined;
    const point = validCoordinates(stop)
      ? { lat: stop.lat, lng: stop.lng }
      : place && validCoordinates(place)
        ? { lat: place.lat, lng: place.lng }
        : undefined;
    const km = previous && point ? distanceKm(previous, point) : undefined;
    const transfer = !scheduled
      ? 0
      : km === undefined
        ? 30
        : Math.max(15, Math.ceil(((km * 1.4) / 20) * 12) * 5);
    const duration = /museum|fort|palace|park/i.test(stop.category ?? "")
      ? 120
      : prefs?.pace === "packed"
        ? 60
        : 90;
    const hours = visitWindow(place?.timings, day.date);
    const earliest = cursor + transfer;
    let start = hours && !hours.closed ? Math.max(earliest, hours.open) : earliest;
    const breakTime = !lunch && start + duration > 810 ? 45 : 0;
    if (breakTime) start = Math.max(start, earliest + breakTime);

    let conflict: string | undefined;
    if (hours?.closed) conflict = "Closed on this day";
    else if (hours && start + duration > hours.close) conflict = "Outside opening hours";
    else if (start + duration > finish) conflict = "Outside available time";

    // An unavailable stop must not consume the time or location of the next visit.
    if (!conflict) {
      scheduled = true;
      previous = point;
      cursor = start + duration;
      if (breakTime) lunch = true;
    }
    return {
      stop,
      place,
      point,
      duration,
      km,
      conflict,
      transfer: conflict ? 0 : transfer,
      breakTime: conflict ? 0 : breakTime,
      start: conflict ? null : start,
    };
  });
}
