import { distanceKm, validCoordinates } from "@aaroh/shared";
import type { ItineraryDay, ItineraryStop, Place, TripPlan } from "../services/contracts";
import { placesForDay } from "./itineraryStops";

export function dayStops(day: ItineraryDay): ItineraryStop[] {
  const stops = [...(day.stops ?? [])];
  const names = stops.length ? (day.places ?? []) : placesForDay(day);
  for (const name of names) {
    if (!stops.some((stop) => stop.name.toLowerCase() === name.toLowerCase())) {
      stops.push({ name, place_id: null, from_catalog: false, category: null, lat: null, lng: null });
    }
  }
  return stops;
}

function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function clockTime(value: number) {
  return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function schedule(plan: TripPlan, day: ItineraryDay, catalog: Map<string, Place>) {
  const prefs = plan.request?.preferences;
  const constraints = prefs?.constraints;
  const arrival = day.date === plan.start_date && constraints?.arrival;
  const departure = day.date === plan.end_date && constraints?.departure;
  let cursor = Math.max(prefs?.pace === "relaxed" ? 600 : 540, arrival ? minutes(arrival) + 60 : 0);
  const finish = Math.min(1200, departure ? minutes(departure) - 90 : 1200);
  let previous: { lat: number; lng: number } | undefined;
  let lunch = cursor >= 840;
  return dayStops(day).map((stop, index) => {
    const place = stop.place_id ? catalog.get(stop.place_id) : undefined;
    const point = validCoordinates(stop)
      ? { lat: stop.lat, lng: stop.lng }
      : place && validCoordinates(place)
        ? { lat: place.lat, lng: place.lng }
        : undefined;
    const km = previous && point ? distanceKm(previous, point) : undefined;
    previous = point;
    const transfer = !index ? 0 : km === undefined ? 30 : Math.max(15, Math.ceil(((km * 1.4) / 20) * 12) * 5);
    const duration = /museum|fort|palace|park/i.test(stop.category ?? "")
      ? 120
      : prefs?.pace === "packed"
        ? 60
        : 90;
    cursor += transfer;
    const breakTime = !lunch && cursor + duration > 810 ? 45 : 0;
    if (breakTime) {
      lunch = true;
      cursor += breakTime;
    }
    const start = cursor;
    cursor += duration;
    return { stop, place, point, transfer, km, duration, breakTime, start: cursor <= finish ? start : null };
  });
}
