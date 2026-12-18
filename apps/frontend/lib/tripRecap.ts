import type { JournalEntry } from "./journal";
import type { ManualVisit } from "./manualPassport";
import type { TripPlan } from "../services/contracts";
import { tripStops } from "./tripCompanion";

export function tripRecap(
  plan: TripPlan,
  visits: Record<string, string>,
  stamps: ManualVisit[],
  entries: JournalEntry[],
  scope: string,
) {
  return plan.itinerary.days.map((day) => {
    const stops = tripStops(day);
    const visited = stops.filter((stop) => !!visits[stop.key]);
    const planned = stops.filter((stop) => !visits[stop.key]);
    const memories = entries.filter(
      (e) =>
        e.trip?.id === plan.trip_id &&
        (e.visit
          ? e.visit.stop.startsWith(day.date + ":") && visits[e.visit.stop] === e.visit.at
          : e.date === day.date),
    );
    const seals = visited.flatMap((stop) => {
      const stamp = stamps.find(
        (s) =>
          s.id === stop.placeId &&
          s.links?.some((l) => l.trip === scope && l.stop === stop.key && l.date === visits[stop.key]),
      );
      return stamp
        ? [{ stamp, stop, at: visits[stop.key], notes: memories.filter((e) => e.visit?.stop === stop.key) }]
        : [];
    });
    return { day, visited, planned, memories, seals };
  });
}
export function recapText(pages: ReturnType<typeof tripRecap>) {
  return pages
    .map(({ day, visited, memories, seals }, i) =>
      [
        "Day " + (i + 1) + " · " + day.date,
        visited.length ? "Visited · " + visited.map((s) => s.name).join(", ") : "No visits recorded",
        ...seals.map((s) => "Manual stamp · " + s.stamp.name),
        ...memories.filter((e) => e.note).map((e) => e.place + " · " + e.note),
      ].join("\n"),
    )
    .join("\n\n");
}
