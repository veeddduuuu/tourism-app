import {
  FESTIVAL_FALLBACK,
  FESTIVAL_IMAGES,
  MONTHS,
} from "../../constants/festivalArt";
import type { Festival } from "../../services/contracts";

/**
 * Display helpers for festival rows. The catalog only stores the month a
 * festival usually falls in (plus an optional length in days) — never an exact
 * date — so nothing here invents one.
 */

/** "October" for 10; null when the month is missing or out of range. */
export function monthName(month: number | null | undefined): string | null {
  if (month == null || month < 1 || month > 12) return null;
  return MONTHS[month - 1] ?? null;
}

/** "Pan-India" for national festivals, otherwise the state name. */
export function regionLabel(f: Pick<Festival, "isNational" | "stateName">): string {
  if (f.isNational) return "Pan-India";
  return f.stateName ?? "India";
}

/** "Lasts 5 days" / "Lasts 1 day"; null when the catalog has no duration. */
export function durationLabel(days: number | null | undefined): string | null {
  if (days == null || days < 1) return null;
  return `Lasts ${days} ${days === 1 ? "day" : "days"}`;
}

export function festivalImage(name: string): string {
  return FESTIVAL_IMAGES[name] ?? FESTIVAL_FALLBACK;
}
