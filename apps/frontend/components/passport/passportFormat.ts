import type { PassportPolicy, PassportVisit } from "../../services/contracts";

/** "40 m" under a kilometre, "1.2 km" / "12 km" above it. */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(0, Math.round(meters))} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** "Sat, 24 Oct 2026, 4:12 pm" in the device locale. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * The verification rules in plain words (Gate 3 is open, so the server marks
 * them provisional). The server stores the distance and the fix's precision
 * with each visit — never the device coordinates.
 */
export function policyText(policy: PassportPolicy): string {
  const parts = [
    `Check-ins are verified by GPS: you need to be within ${policy.radiusM} m of the place with a location fix of ${policy.maxAccuracyM} m or better.`,
    "Aaroh keeps only the distance and how precise the fix was, not your coordinates.",
    `Checking in again at the same place within ${policy.repeatWindowH} hours counts once.`,
  ];
  if (policy.provisional) parts.push("These rules are provisional.");
  return parts.join(" ");
}

/** "Verified · about 40 m away" / "Not counted · too far (about 1.2 km away)". */
export function visitStatusText(visit: PassportVisit): string {
  const away = visit.distanceM != null ? `about ${formatDistance(visit.distanceM)} away` : null;
  if (visit.status === "verified") {
    return ["Verified", away].filter(Boolean).join(" · ");
  }
  const reason =
    visit.rejectReason === "too_far"
      ? "too far"
      : visit.rejectReason === "low_accuracy"
        ? "location not precise enough"
        : "not verified";
  return `Not counted · ${reason}${away ? ` (${away})` : ""}`;
}
