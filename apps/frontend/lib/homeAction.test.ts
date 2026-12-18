import assert from "node:assert/strict";
import test from "node:test";
import { owningTab, primaryTabs, tourTargets } from "../constants/navigation";
import { SHOWCASE, visibleShowcase } from "../constants/showcase";
import {
  countdownLabel,
  daysUntilDate,
  homeAction,
  parseRecentSearches,
  rotatingFeatureIntro,
  selectHomeTrip,
} from "./homeAction";
import type { SavedTrip, TripPlan } from "../services/contracts";
import type { TripPrefs } from "../stores/appStore";

function makePlan(overrides: Partial<TripPlan> = {}): TripPlan {
  return {
    trip_id: "trip-jaipur-1",
    destination: "Jaipur",
    start_date: "2026-11-12",
    end_date: "2026-11-14",
    itinerary: { days: [] },
    budget: { total: 40000, currency: "INR" },
    ...overrides,
  } as TripPlan;
}

test("secondary routes select their parent tabs without adding destinations", () => {
  assert.equal(primaryTabs.length, 5);
  assert.equal(new Set(Object.values(tourTargets)).size, 4);
  for (const child of ["food", "festivals", "history"]) assert.equal(owningTab(child), "explore");
  for (const alias of ["trips", "my-trips", "ai-plan"]) assert.equal(owningTab(alias), "my-trips");
  assert.equal(owningTab("translate"), "tools");
  assert.equal(owningTab("profile"), "profile");
});

test("Home covers guest/new, draft, upcoming, active and completed states", () => {
  const plan = makePlan();
  const draft = { destination: "Jaipur" } as TripPrefs;

  assert.equal(homeAction(plan, draft, "2026-11-12", false).kind, "active");
  assert.equal(homeAction(plan, draft, "2026-11-14", false).kind, "active");
  assert.equal(homeAction(plan, draft, "2026-11-15", true).kind, "active");

  assert.equal(homeAction(plan, draft, "2026-11-10", false).kind, "draft");

  const upcoming = homeAction(plan, null, "2026-11-10", false);
  assert.equal(upcoming.kind, "upcoming");
  assert.equal(upcoming.daysUntil, 2);
  assert.equal(countdownLabel(upcoming.daysUntil, plan.start_date), "Starts in 2 days · 2026-11-12");
  assert.equal(countdownLabel(1, plan.start_date), "Starts tomorrow · 2026-11-12");
  assert.equal(daysUntilDate("2026-11-12", "2026-11-10"), 2);

  const completedByDate = homeAction(plan, null, "2026-11-15", false);
  assert.equal(completedByDate.kind, "completed");

  const completedByEnd = homeAction(plan, null, "2026-11-13", false, true);
  assert.equal(completedByEnd.kind, "completed");

  // Draft takes precedence over a past completed trip so users can plan next trip.
  assert.equal(homeAction(plan, draft, "2026-11-15", false).kind, "draft");

  // Guest / no trip state
  assert.equal(homeAction(null, null, "2026-11-15", false).kind, "new");
});

test("selectHomeTrip resolves active, nearest upcoming and most recent completed history records", () => {
  const pastOlder = {
    id: "saved-old",
    generatedItinerary: makePlan({ trip_id: "old", destination: "Agra", start_date: "2026-09-01", end_date: "2026-09-03" }),
  } as SavedTrip;
  const pastRecent = {
    id: "saved-recent",
    generatedItinerary: makePlan({ trip_id: "recent", destination: "Pune", start_date: "2026-11-01", end_date: "2026-11-03" }),
  } as SavedTrip;
  const futureFar = {
    id: "saved-far",
    generatedItinerary: makePlan({ trip_id: "far", destination: "Kochi", start_date: "2026-12-20", end_date: "2026-12-23" }),
  } as SavedTrip;
  const futureSoon = {
    id: "saved-soon",
    generatedItinerary: makePlan({ trip_id: "soon", destination: "Jaipur", start_date: "2026-11-20", end_date: "2026-11-22" }),
  } as SavedTrip;
  const activeToday = {
    id: "saved-now",
    generatedItinerary: makePlan({ trip_id: "now", destination: "Udaipur", start_date: "2026-11-10", end_date: "2026-11-14" }),
  } as SavedTrip;

  const pickedActive = selectHomeTrip(null, [pastRecent, futureSoon, activeToday], "2026-11-12", null, null);
  assert.equal(pickedActive.plan?.trip_id, "now");
  assert.equal(pickedActive.savedId, "saved-now");

  const pickedUpcoming = selectHomeTrip(null, [pastRecent, futureFar, futureSoon], "2026-11-12", null, null);
  assert.equal(pickedUpcoming.plan?.trip_id, "soon");

  const pickedCompleted = selectHomeTrip(null, [pastOlder, pastRecent], "2026-11-12", null, null);
  assert.equal(pickedCompleted.plan?.trip_id, "recent");

  const pickedEnded = selectHomeTrip(null, [activeToday], "2026-11-12", null, "now");
  assert.equal(pickedEnded.plan?.trip_id, "now");
  assert.equal(pickedEnded.ended, true);
});

test("Showcase keeps diagnostics internal, moves credits out of directory and preserves legacy links", () => {
  const publicWeb = visibleShowcase(true);
  const publicNative = visibleShowcase(false);

  assert.equal(publicWeb.some((item) => item.id === "privacy"), false);
  assert.equal(publicWeb.some((item) => item.id === "credits"), false);
  assert.equal(publicWeb.some((item) => item.id === "cinema"), false);
  assert.equal(publicWeb.some((item) => /india in motion/i.test(item.title)), false);
  assert.equal(publicNative.some((item) => item.webOnly), false);

  // Legacy links still resolve via SHOWCASE
  assert.ok(SHOWCASE.some((item) => item.id === "privacy" && item.route === "/diagnostics"));
  assert.ok(SHOWCASE.some((item) => item.id === "credits" && item.route === "/credits"));

  // Rotating feature introduction rotates deterministically and excludes internal entries
  const day1 = rotatingFeatureIntro(SHOWCASE, "2026-12-18", true);
  const day2 = rotatingFeatureIntro(SHOWCASE, "2026-12-19", true);
  assert.ok(day1);
  assert.ok(day2);
  assert.notEqual(day1.id, day2.id);
  assert.notEqual(day1.id, "privacy");
  assert.notEqual(day1.id, "credits");
});

test("parseRecentSearches trims, deduplicates and caps valid search terms", () => {
  assert.deepEqual(parseRecentSearches(null), []);
  assert.deepEqual(parseRecentSearches("not-json"), []);
  assert.deepEqual(
    parseRecentSearches(JSON.stringify([" Pune ", "pune", "a", "Jaipur", "Hampi", "Dosa", "Diwali", "Kochi"])),
    ["Pune", "Jaipur", "Hampi", "Dosa", "Diwali"],
  );
});
