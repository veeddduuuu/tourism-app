import assert from "node:assert/strict";
import test from "node:test";
import { owningTab, primaryTabs, tourTargets } from "../constants/navigation";
import { homeAction } from "./homeAction";
import type { TripPlan } from "../services/contracts";
import type { TripPrefs } from "../stores/appStore";

test("secondary routes select their parent tabs without adding destinations", () => {
  assert.equal(primaryTabs.length, 5);
  assert.equal(new Set(Object.values(tourTargets)).size, 4);
  for (const child of ["food", "festivals", "history"]) assert.equal(owningTab(child), "explore");
  for (const alias of ["trips", "my-trips", "ai-plan"]) assert.equal(owningTab(alias), "my-trips");
  assert.equal(owningTab("translate"), "tools");
  assert.equal(owningTab("profile"), "profile");
});

test("Home prioritises today's trip and tracking, then resumes a draft before starting over", () => {
  const plan = { start_date: "2026-11-12", end_date: "2026-11-14" } as TripPlan;
  const draft = { destination: "Jaipur" } as TripPrefs;
  assert.equal(homeAction(plan, draft, "2026-11-12", false).kind, "active");
  assert.equal(homeAction(plan, draft, "2026-11-14", false).kind, "active");
  assert.equal(homeAction(plan, draft, "2026-11-15", true).kind, "active");
  assert.equal(homeAction(plan, draft, "2026-11-10", false).kind, "draft");
  assert.equal(homeAction(plan, null, "2026-11-10", false).kind, "upcoming");
  assert.equal(homeAction(plan, null, "2026-11-15", false).kind, "new");
  assert.equal(homeAction(null, null, "2026-11-15", false).kind, "new");
});
