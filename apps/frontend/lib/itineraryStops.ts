import type { ItineraryDay } from "../services/contracts";

export function cityForDay(day: ItineraryDay, destination: string): string {
  const named = day.city?.trim();
  if (named) return named;
  return destination.split(",")[0]?.trim() || destination;
}

export function placesForDay(day: ItineraryDay): string[] {
  const explicit = (day.places ?? [])
    .map((p) => p.trim())
    .filter(Boolean);
  if (explicit.length) {
    return [...new Set(explicit)].slice(0, 6);
  }
  return extractFromSlots([day.morning, day.afternoon, day.evening]);
}

function extractFromSlots(slots: string[]): string[] {
  const out: string[] = [];
  for (const slot of slots) {
    if (!slot?.trim()) continue;
    const chunk = slot.split(/[.;•—–|]/)[0]?.trim() ?? "";
    const cleaned = chunk.replace(/[,:].*$/, "").trim();
    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length < 1 || words.length > 8) continue;
    if (!/^[A-Z]/.test(cleaned)) continue;
    if (cleaned.length < 3 || cleaned.length > 64) continue;
    out.push(cleaned);
  }
  return [...new Set(out)].slice(0, 5);
}
