import { monthName } from "./festivalFormat";

/**
 * Reminder presets computed on the device. No date picker is installed and
 * festivals only carry a month, so we offer two fixed times at 09:00 local
 * time, each rolled forward to its next future occurrence.
 */

export type ReminderPresetKey = "week_before" | "month_start";

export interface ReminderPreset {
  key: ReminderPresetKey;
  /** "1 week before October" / "On 1 October" */
  label: string;
  date: Date;
}

const REMIND_HOUR = 9;

/**
 * Next future (month, day) at 09:00 local. `day` may be ≤ 0 — JS dates roll it
 * into the previous month, so day -6 is exactly one week before the 1st.
 */
function nextOccurrence(month: number, day: number, now: Date): Date {
  const year = now.getFullYear();
  // "1 week before January" can already be past for next January too, hence +2.
  for (let y = year; y <= year + 2; y++) {
    const at = new Date(y, month - 1, day, REMIND_HOUR, 0, 0, 0);
    if (at.getTime() > now.getTime()) return at;
  }
  return new Date(year + 2, month - 1, day, REMIND_HOUR, 0, 0, 0);
}

/** Both presets for a festival month (1–12); empty when the month is unknown. */
export function buildPresets(month: number | null, now: Date = new Date()): ReminderPreset[] {
  const name = monthName(month);
  if (!name || month == null) return [];
  return [
    {
      key: "week_before",
      label: `1 week before ${name}`,
      date: nextOccurrence(month, -6, now),
    },
    {
      key: "month_start",
      label: `On 1 ${name}`,
      date: nextOccurrence(month, 1, now),
    },
  ];
}

/** Device IANA zone, e.g. "Asia/Kolkata"; undefined lets the server default apply. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** "Sat, 24 Oct 2026, 9:00 am" in the device locale. */
export function formatReminderDate(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Long form for screen readers: "Saturday, 24 October 2026, 9:00 am". */
export function formatReminderDateLong(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Plain-language reminder status that explicitly distinguishes a saved account
 * reminder from a delivered notification.
 */
export function reminderStatusLabel(
  deliveryState: "scheduled" | "cancelled" | "sent",
  delivery: string | null | undefined,
  remindAt: Date | string,
  now: Date = new Date()
): string {
  if (deliveryState === "cancelled") return "Cancelled";
  if (deliveryState === "sent") return "Notification delivered";
  const target = typeof remindAt === "string" ? new Date(remindAt) : remindAt;
  if (target.getTime() <= now.getTime()) {
    return delivery === "not_configured"
      ? "Saved · Reminder time passed (notifications not active)"
      : "Reminder time passed";
  }
  return delivery === "not_configured"
    ? "Saved to account · Notification delivery not yet active"
    : "Scheduled for notification";
}
