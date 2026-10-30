import { apiDelete, apiGet, apiPatch, apiPost } from "../http";
import type { FestivalReminder, ReminderDelivery } from "../contracts";

export interface RemindersResult {
  items: FestivalReminder[];
  /** "not_configured" means reminders are saved but nothing is sent yet. */
  delivery: ReminderDelivery;
}

/** GET /reminders — the signed-in user's festival reminders. */
export async function getReminders(signal?: AbortSignal): Promise<RemindersResult> {
  const res = await apiGet<{ data: FestivalReminder[]; delivery: ReminderDelivery }>(
    "/reminders",
    undefined,
    { signal }
  );
  return { items: res.data, delivery: res.delivery };
}

/** POST /reminders — create or replace the reminder for one festival. */
export async function setFestivalReminder(input: {
  festivalId: string;
  /** ISO 8601 with offset, must be in the future. */
  remindAt: string;
  timezone?: string;
  note?: string | null;
}): Promise<{ reminder: FestivalReminder; delivery: ReminderDelivery }> {
  const res = await apiPost<{ data: FestivalReminder; delivery: ReminderDelivery }>(
    "/reminders",
    input
  );
  return { reminder: res.data, delivery: res.delivery };
}

/** PATCH /reminders/:id — reschedule, edit note, or cancel/uncancel. */
export async function updateReminder(
  id: string,
  patch: { remindAt?: string; timezone?: string; note?: string | null; cancelled?: boolean }
): Promise<FestivalReminder> {
  const res = await apiPatch<{ data: FestivalReminder }>(
    `/reminders/${encodeURIComponent(id)}`,
    patch
  );
  return res.data;
}

/** DELETE /reminders/:id */
export async function deleteReminder(id: string): Promise<void> {
  await apiDelete(`/reminders/${encodeURIComponent(id)}`);
}
