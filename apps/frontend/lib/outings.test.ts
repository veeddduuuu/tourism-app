import test from "node:test";
import assert from "node:assert/strict";

import type { Place } from "../services/contracts";
import {
  buildOutingPlan,
  buildTripDraftFromOuting,
  defaultOutingPreferences,
  deserializeOutingPreferences,
  evaluateCost,
  evaluateTimings,
  MOOD_OPTIONS,
  parsePreferencesFromParams,
  RADIUS_OPTIONS,
  resolveDurationMinutes,
  resolveRadiusKm,
  serializeOutingPreferences,
  type OutingOrigin,
  type OutingPreferences,
} from "./outings";

function makePlace(overrides: Partial<Place> & { id: string; name: string }): Place {
  return {
    category: "heritage",
    lat: 18.5196,
    lng: 73.8553,
    rating: 4.3,
    entryFee: 25,
    timings: "9:00 AM - 5:30 PM",
    historyBrief: "Historic Maratha-era landmark in central Pune.",
    images: ["https://example.com/place.jpg"],
    wikipediaUrl: "https://en.wikipedia.org/wiki/Pune",
    cityId: "city-pune",
    cityName: "Pune",
    stateId: "state-mh",
    stateName: "Maharashtra",
    source: "Aaroh catalog · Wikidata/Wikipedia",
    ...overrides,
  };
}

const PUNE_ORIGIN: OutingOrigin = {
  cityName: "Pune",
  stateName: "Maharashtra",
  label: "Pune centre",
  point: { lat: 18.5204, lng: 73.8567 },
  source: "city_center",
};

const BASE_PREFS: OutingPreferences = {
  ...defaultOutingPreferences(new Date("2026-12-19T10:00:00+05:30")),
  originCity: "Pune",
  durationPreset: "two_hours",
  transport: "auto_cab",
  radius: "5km",
  budgetInr: 500,
  mood: "heritage",
  rainMode: false,
  startHour: 10,
  weekday: 6, // Saturday
};

test("D18 exposes all nine required moods and four distance filters", () => {
  const moodKeys = MOOD_OPTIONS.map((m) => m.key);
  for (const required of [
    "nature",
    "heritage",
    "food",
    "photography",
    "date",
    "family",
    "shopping",
    "culture",
    "surprise",
  ]) {
    assert.ok(moodKeys.includes(required as never), `missing mood ${required}`);
  }
  assert.deepEqual(
    RADIUS_OPTIONS.map((r) => r.key),
    ["walking", "5km", "one_hour", "day_away"],
  );
  assert.equal(resolveRadiusKm("walking", "walk"), 2);
  assert.equal(resolveRadiusKm("5km", "auto_cab"), 5);
  assert.equal(resolveRadiusKm("day_away", "car"), 120);
});

test("Pune with 2 hours and ₹500 separates feasible, partial evidence, closed, and over-budget stops", () => {
  const places: Place[] = [
    // Feasible within 2h and ₹500 (close, open at 10 AM, ₹25 entry)
    makePlace({
      id: "shaniwar-wada",
      name: "Shaniwar Wada",
      lat: 18.5196,
      lng: 73.8553,
      rating: 4.6,
      entryFee: 25,
      timings: "9:30 AM - 5:00 PM",
    }),
    // Feasible overlooked heritage museum
    makePlace({
      id: "kelkar-museum",
      name: "Raja Dinkar Kelkar Museum",
      category: "museum",
      lat: 18.5108,
      lng: 73.8543,
      rating: 4.2,
      entryFee: 100,
      timings: "10:00 AM - 5:30 PM",
      historyBrief: "Quiet heritage museum of everyday Deccan artefacts and folk art.",
    }),
    // Missing price & missing timings -> partial_evidence (never fabricated!)
    makePlace({
      id: "lal-mahal",
      name: "Lal Mahal",
      lat: 18.5189,
      lng: 73.8565,
      rating: 4.1,
      entryFee: null,
      timings: null,
    }),
    // Closed on Saturdays
    makePlace({
      id: "vishrambaug-wada",
      name: "Vishrambaug Wada",
      lat: 18.5143,
      lng: 73.8547,
      rating: 4.0,
      entryFee: 20,
      timings: "10:00 AM - 6:00 PM (Closed Saturdays)",
    }),
    // Over ₹500 budget
    makePlace({
      id: "private-heritage-walk",
      name: "Private Heritage Estate",
      lat: 18.522,
      lng: 73.858,
      rating: 4.4,
      entryFee: 1200,
      timings: "9:00 AM - 6:00 PM",
    }),
  ];

  const plan = buildOutingPlan({
    places,
    origin: PUNE_ORIGIN,
    prefs: BASE_PREFS,
    today: new Date("2026-12-19T10:00:00+05:30"),
  });

  assert.deepEqual(
    plan.feasible.map((r) => r.place.id).sort(),
    ["kelkar-museum", "shaniwar-wada"],
  );
  // Return leg is included in totalMin
  for (const rec of plan.feasible) {
    assert.ok(rec.timing.outboundMin !== null && rec.timing.returnMin !== null);
    assert.equal(rec.timing.totalMin, rec.timing.outboundMin + rec.timing.dwellMin + rec.timing.returnMin);
    assert.ok((rec.timing.totalMin ?? 999) <= 120);
    assert.ok(rec.sourceLabel.length > 0);
  }

  // Missing price stays unverified and lands in partialEvidence
  assert.deepEqual(plan.partialEvidence.map((r) => r.place.id), ["lal-mahal"]);
  assert.equal(plan.partialEvidence[0].cost.status, "unverified");
  assert.equal(plan.partialEvidence[0].cost.verifiedEntryInr, null);
  assert.ok(plan.partialEvidence[0].missingEvidence.some((m) => m.includes("Entry fee")));
  assert.ok(plan.partialEvidence[0].missingEvidence.some((m) => m.includes("Opening hours")));

  // Closed stop is separated with next-open hint
  assert.deepEqual(plan.closedAlternatives.map((r) => r.place.id), ["vishrambaug-wada"]);
  assert.equal(plan.closedAlternatives[0].timings.status, "closed");
  assert.ok(plan.closedAlternatives[0].timings.nextOpenHint?.includes("Sunday"));

  // Over-budget stop is excluded from feasible
  assert.deepEqual(plan.overBudgetOrFar.map((r) => r.place.id), ["private-heritage-walk"]);
  assert.ok(plan.overBudgetOrFar[0].infeasibleReasons.includes("over_budget"));
});

test("Rainy weather (live forecast or manual toggle) promotes indoor stops and flags outdoor stops", () => {
  const places: Place[] = [
    makePlace({
      id: "kelkar-museum",
      name: "Raja Dinkar Kelkar Museum",
      category: "museum",
      lat: 18.5108,
      lng: 73.8543,
      entryFee: 100,
      timings: "10:00 AM - 5:30 PM",
    }),
    makePlace({
      id: "parvati-hill",
      name: "Parvati Hill Park",
      category: "nature",
      lat: 18.496,
      lng: 73.846,
      entryFee: 0,
      timings: "6:00 AM - 8:00 PM",
      historyBrief: "Open hill viewpoint and garden overlooking Pune.",
    }),
  ];

  // Triggered via live weather forecast (75% rain)
  const plan = buildOutingPlan({
    places,
    origin: PUNE_ORIGIN,
    prefs: { ...BASE_PREFS, mood: "surprise", rainMode: false },
    weather: {
      rainChance: 75,
      level: "rain",
      title: "Showers likely",
      advice: "Carry rainwear",
      fetchedAt: "2026-12-19T04:00:00Z",
      source: "Open-Meteo",
    },
  });

  assert.equal(plan.rainActive, true);
  assert.ok(plan.rainReason?.includes("75%"));
  assert.deepEqual(plan.feasible.map((r) => r.place.id), ["kelkar-museum"]);
  assert.deepEqual(plan.weatherAlternatives.map((r) => r.place.id), ["parvati-hill"]);
  assert.ok(plan.weatherAlternatives[0].infeasibleReasons.includes("rain_exposed"));
});

test("Changed start location recomputes distance, return leg, and feasibility", () => {
  const places: Place[] = [
    makePlace({
      id: "shaniwar-wada",
      name: "Shaniwar Wada",
      lat: 18.5196,
      lng: 73.8553,
      entryFee: 25,
      timings: "9:30 AM - 5:00 PM",
    }),
  ];

  // From central Pune (0.2 km away) -> feasible within 5 km & 2 hours
  const fromCenter = buildOutingPlan({
    places,
    origin: PUNE_ORIGIN,
    prefs: BASE_PREFS,
  });
  assert.equal(fromCenter.feasible.length, 1);

  // Move start location to Hinjawadi (~16 km away) with 5 km radius -> outside_radius
  const hinjawadiOrigin: OutingOrigin = {
    cityName: "Pune",
    stateName: "Maharashtra",
    label: "Hinjawadi",
    point: { lat: 18.5913, lng: 73.7389 },
    source: "manual",
  };
  const fromHinjawadi = buildOutingPlan({
    places,
    origin: hinjawadiOrigin,
    prefs: BASE_PREFS,
  });
  assert.equal(fromHinjawadi.feasible.length, 0);
  assert.equal(fromHinjawadi.overBudgetOrFar.length, 1);
  assert.ok(fromHinjawadi.overBudgetOrFar[0].infeasibleReasons.includes("outside_radius"));
  assert.ok((fromHinjawadi.overBudgetOrFar[0].timing.distanceKm ?? 0) > 12);
});

test("No match returns empty feasible list with actionable recovery hints", () => {
  const places: Place[] = [
    makePlace({
      id: "shaniwar-wada",
      name: "Shaniwar Wada",
      category: "heritage",
      historyBrief: "Historic fortification.",
    }),
  ];

  const plan = buildOutingPlan({
    places,
    origin: PUNE_ORIGIN,
    prefs: { ...BASE_PREFS, mood: "shopping" },
  });

  assert.equal(plan.feasible.length, 0);
  assert.equal(plan.partialEvidence.length, 0);
  assert.ok(plan.recoveryHints.length >= 1);
  assert.ok(plan.recoveryHints[0].includes("Shopping"));
});

test("evaluateTimings handles open, closed-before-open, closing-soon, 24h, and missing", () => {
  assert.equal(evaluateTimings("9:00 AM - 5:00 PM", 10 * 60, 45, 2).status, "open");
  assert.equal(evaluateTimings("9:00 AM - 5:00 PM", 7 * 60, 45, 2).status, "closed");
  assert.equal(evaluateTimings("9:00 AM - 5:00 PM", 16 * 60 + 45, 45, 2).status, "closed");
  assert.equal(evaluateTimings("Open 24 hours", 22 * 60, 45, 2).status, "open");
  assert.equal(evaluateTimings(null, 10 * 60, 45, 2).status, "unverified");
});

test("evaluateCost never fabricates missing fees and flags over-budget", () => {
  const missing = evaluateCost(null, 500, "auto_cab");
  assert.equal(missing.status, "unverified");
  assert.equal(missing.verifiedEntryInr, null);

  const within = evaluateCost(50, 500, "walk");
  assert.equal(within.status, "verified_within");
  assert.equal(within.unverifiedNotes.length, 0);

  const over = evaluateCost(600, 500, "walk");
  assert.equal(over.status, "verified_over");
});

test("Custom duration clamping, URL param parsing, preference round-trip, and trip handoff", () => {
  assert.equal(resolveDurationMinutes({ durationPreset: "custom", customMinutes: 10 }), 30);
  assert.equal(resolveDurationMinutes({ durationPreset: "custom", customMinutes: 150 }), 150);

  const parsed = parsePreferencesFromParams(
    { city: "Jaipur", duration: "half_day", budget: "1500", mood: "photography", transport: "walk", radius: "walking", rain: "1" },
    BASE_PREFS,
  );
  assert.equal(parsed.originCity, "Jaipur");
  assert.equal(parsed.durationPreset, "half_day");
  assert.equal(parsed.budgetInr, 1500);
  assert.equal(parsed.mood, "photography");
  assert.equal(parsed.transport, "walk");
  assert.equal(parsed.radius, "walking");
  assert.equal(parsed.rainMode, true);

  const restored = deserializeOutingPreferences(serializeOutingPreferences(parsed), BASE_PREFS);
  assert.equal(restored.originCity, "Jaipur");
  assert.equal(restored.mood, "photography");
  assert.equal(restored.rainMode, true);

  const draft = buildTripDraftFromOuting({
    origin: PUNE_ORIGIN,
    prefs: BASE_PREFS,
    selectedPlace: makePlace({ id: "p1", name: "Shaniwar Wada" }),
    today: new Date("2026-12-19T10:00:00+05:30"),
  });
  assert.equal(draft.destination, "Pune, Maharashtra");
  assert.equal(draft.origin, "Pune");
  assert.equal(draft.budget, 500);
  assert.equal(draft.currency, "INR");
  assert.deepEqual(draft.interests, ["monuments", "museums"]);
});
