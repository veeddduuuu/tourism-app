import assert from "node:assert/strict";
import test from "node:test";
import { buildPresets, reminderStatusLabel } from "./reminderPresets";

test("unknown or invalid months cannot produce reminder dates", () => {
  for (const month of [null, 0, 13]) assert.deepEqual(buildPresets(month), []);
});

test("seasonal reminders use the start of the month and its preceding week", () => {
  const now = new Date(2026, 11, 18, 12);
  const [week, start] = buildPresets(1, now);
  assert.deepEqual(week.date, new Date(2026, 11, 25, 9));
  assert.deepEqual(start.date, new Date(2027, 0, 1, 9));
  assert.equal(week.label, "1 week before January");
  assert.equal(start.label, "On 1 January");
});

test("a reminder time that has already arrived rolls forward independently", () => {
  const now = new Date(2026, 11, 25, 9);
  const [week, start] = buildPresets(1, now);
  assert.deepEqual(week.date, new Date(2027, 11, 25, 9));
  assert.deepEqual(start.date, new Date(2027, 0, 1, 9));
});

test("reminder status distinguishes saved account reminders from delivered notifications", () => {
  const now = new Date("2026-12-19T00:00:00Z");
  const future = new Date("2027-01-01T09:00:00Z");
  const past = new Date("2026-12-01T09:00:00Z");

  assert.match(
    reminderStatusLabel("scheduled", "not_configured", future, now),
    /Saved to account.*not yet active/i
  );
  assert.equal(
    reminderStatusLabel("sent", "not_configured", past, now),
    "Notification delivered"
  );
  assert.equal(
    reminderStatusLabel("cancelled", "not_configured", future, now),
    "Cancelled"
  );
  assert.match(
    reminderStatusLabel("scheduled", "not_configured", past, now),
    /time passed/i
  );
});
