import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyCalendarProposalLocal,
  buildProposalFromFestivalOverlay,
  CalendarProposalError,
  computeTripRevision,
  previewCalendarProposal,
  readPendingCalendarProposal,
  undoCalendarProposalLocal,
  writePendingCalendarProposal,
} from "./calendarProposal";
import type { CalendarProposal, TripPlan } from "../services/contracts";

function makePlan(): TripPlan {
  return {
    trip_id: "trip-pune-1",
    destination: "Pune",
    start_date: "2026-09-14",
    end_date: "2026-09-15",
    summary: "2 days in Pune",
    request: {
      destination: "Pune",
      start_date: "2026-09-14",
      end_date: "2026-09-15",
      budget: { amount: 25000, currency: "INR" },
      travelers: 2,
      preferences: { pace: "moderate", interests: ["heritage", "food"] },
    },
    weather: { summary: "Mild", daily: [], alerts: [], packing_tips: ["Carry a light raincoat"], source: "llm" },
    safety: { summary: "Normal", risk_level: "low", safe_to_visit: true, concerns: [], recommendations: [], headlines: [], sources_note: "" },
    travel: { summary: "Rail", to_destination: [], local_transport: [], tips: ["Use Pune Metro where available"] },
    hotels: { summary: "Central", recommendations: [] },
    itinerary: {
      summary: "2 days in Pune",
      days: [
        {
          date: "2026-09-14",
          theme: "Old Pune",
          city: "Pune",
          morning: "Shaniwar Wada",
          afternoon: "Dagdusheth Halwai Ganpati Temple",
          evening: "Tulshi Baug",
          meals: ["Misal Pav"],
          places: ["Shaniwar Wada", "Dagdusheth Halwai Ganpati Temple", "Tulshi Baug"],
          stops: [
            { name: "Shaniwar Wada", place_id: "p-shaniwar", from_catalog: true, category: "fort", lat: 18.5195, lng: 73.8553 },
            { name: "Dagdusheth Halwai Ganpati Temple", place_id: "p-dagdusheth", from_catalog: true, category: "temple", lat: 18.5164, lng: 73.8561 },
            { name: "Tulshi Baug", place_id: "p-tulshi", from_catalog: true, category: "market", lat: 18.5142, lng: 73.8557 },
          ],
          estimated_cost: 4000,
          weather_note: "",
        },
        {
          date: "2026-09-15",
          theme: "Museums & hills",
          city: "Pune",
          morning: "Aga Khan Palace",
          afternoon: "Raja Dinkar Kelkar Museum",
          evening: "FC Road",
          meals: ["Puran Poli"],
          places: ["Aga Khan Palace", "Raja Dinkar Kelkar Museum"],
          stops: [
            { name: "Aga Khan Palace", place_id: "p-aga", from_catalog: true, category: "heritage", lat: 18.5525, lng: 73.9015 },
            { name: "Raja Dinkar Kelkar Museum", place_id: "p-kelkar", from_catalog: true, category: "museum", lat: 18.5108, lng: 73.8543 },
          ],
          estimated_cost: 3500,
          weather_note: "",
        },
      ],
    },
    budget: {
      travel: 2000,
      lodging: 5000,
      food: 3500,
      activities: 4000,
      misc: 0,
      total: 14500,
      currency: "INR",
      within_budget: true,
      variance: -10500,
      suggestions: [],
    },
    critique: { overall_score: 8, strengths: [], issues: [], revised_priorities: [] },
    meta: { model: "test", agents: ["itinerary"], generated_at: "2026-09-01T00:00:00Z" },
    festival_overlay: {
      status: "month_matches",
      items: [{ id: "fest-ganesh", name: "Ganesh Chaturthi", month: 9, state: "Maharashtra", national: false, source: "Catalog" }],
    },
  };
}

test("calendar proposal applies once, blocks duplicate and stale revisions, and restores on undo", () => {
  const plan = makePlan();
  const proposal = buildProposalFromFestivalOverlay(plan, plan.festival_overlay!.items[0], "include_celebration");

  const preview = previewCalendarProposal(plan, proposal);
  assert.equal(preview.canApply, true);
  assert.equal(preview.budgetDelta, 0);
  assert.ok(preview.warnings.some((w) => /not independently confirmed/i.test(w)));

  const { plan: applied } = applyCalendarProposalLocal(plan, proposal);
  assert.equal(applied.accepted_festivals?.length, 1);
  assert.notEqual(computeTripRevision(applied), computeTripRevision(plan));

  // Duplicate acceptance rejected
  assert.throws(
    () => applyCalendarProposalLocal(applied, { ...proposal, tripRevision: computeTripRevision(applied) }),
    (err: unknown) => err instanceof CalendarProposalError && err.code === "duplicate_proposal",
  );

  // Stale revision rejected
  assert.throws(
    () => applyCalendarProposalLocal(plan, { ...proposal, tripRevision: "rev-stale" }),
    (err: unknown) => err instanceof CalendarProposalError && err.code === "stale_revision",
  );

  // Undo restores original plan and fails on stale undo revision
  assert.throws(
    () => undoCalendarProposalLocal(applied, "rev-stale"),
    (err: unknown) => err instanceof CalendarProposalError && err.code === "stale_revision",
  );
  const restored = undoCalendarProposalLocal(applied, computeTripRevision(applied));
  assert.deepEqual(restored.itinerary, plan.itinerary);
  assert.equal(restored.accepted_festivals, undefined);
});

test("avoid_affected_areas respects confirmed evidence, protects locked stops, and storage handoff round-trips", () => {
  const plan = makePlan();
  const confirmed: CalendarProposal = {
    proposalId: "prop-ganesh-confirmed",
    eventId: "fest-ganesh",
    eventName: "Ganesh Visarjan Procession",
    occurrence: { verified: true, startDate: "2026-09-14", endDate: "2026-09-14", uncertain: false },
    source: { label: "Pune Municipal Traffic Advisory" },
    locality: { city: "Pune", state: "Maharashtra", scope: "city" },
    start: "2026-09-14",
    end: "2026-09-14",
    affectedStopIds: ["p-tulshi"],
    accessEvidence: { status: "confirmed", summary: "Laxmi Road & Tulshi Baug closed to vehicles from 14:00." },
    choice: "avoid_affected_areas",
    tripRevision: computeTripRevision(plan),
    alternatives: [{ stopId: "p-pataleshwar", name: "Pataleshwar Cave Temple", reason: "Outside procession corridor" }],
  };

  const { plan: avoided, preview } = applyCalendarProposalLocal(plan, confirmed);
  assert.deepEqual(avoided.itinerary.days[0].places, [
    "Shaniwar Wada",
    "Dagdusheth Halwai Ganpati Temple",
    "Pataleshwar Cave Temple",
  ]);
  assert.deepEqual(preview.changes[0].removedStops, ["Tulshi Baug"]);

  // Storage round-trip for D07 -> D15 handoff
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
  writePendingCalendarProposal(plan.trip_id, confirmed, storage);
  assert.deepEqual(readPendingCalendarProposal(plan.trip_id, storage), confirmed);
  writePendingCalendarProposal(plan.trip_id, null, storage);
  assert.equal(readPendingCalendarProposal(plan.trip_id, storage), null);
});
