import assert from "node:assert/strict";
import test from "node:test";
import type { Festival, TripPlan } from "../../services/contracts";
import { filterFestivalsForCalendar, matchScopeLabel } from "./festivalCalendar";
import { resolveFestivalGuide } from "./festivalGuideData";
import {
  buildCalendarProposal,
  computeDateRangeOverlap,
  parseIsoDate,
  visitWindowFromTrip,
  type TravellerChoice,
} from "./festivalImpact";

const PONGAL: Festival = {
  id: "11111111-1111-4111-8111-111111111111",
  stateId: "st-tn",
  name: "Pongal",
  month: 1,
  durationDays: 4,
  description: "Tamil harvest thanksgiving.",
  traditions: "Kolam, sugarcane, and boiling fresh rice.",
  isNational: false,
  stateName: "Tamil Nadu",
  source: "catalog:festivals",
  updatedAt: "2026-12-18T00:00:00.000Z",
};

const ONAM: Festival = {
  id: "22222222-2222-4222-8222-222222222222",
  stateId: "st-kl",
  name: "Onam",
  month: 9,
  durationDays: 10,
  description: "Kerala harvest festival.",
  traditions: "Pookalam and Onam sadya.",
  isNational: false,
  stateName: "Kerala",
};

const GANESH: Festival = {
  id: "33333333-3333-4333-8333-333333333333",
  stateId: "st-mh",
  name: "Ganesh Chaturthi",
  month: 9,
  durationDays: 10,
  description: "Public pandals and visarjan in Maharashtra.",
  traditions: "Modak offerings and processions.",
  isNational: false,
  stateName: "Maharashtra",
};

const TEEJ: Festival = {
  id: "44444444-4444-4444-8444-444444444444",
  stateId: "st-rj",
  name: "Teej",
  month: 8,
  durationDays: 2,
  description: "Monsoon festival of Parvati in Jaipur.",
  traditions: "Ghevar and evening procession.",
  isNational: false,
  stateName: "Rajasthan",
};

const CHRISTMAS: Festival = {
  id: "55555555-5555-4555-8555-555555555555",
  stateId: null,
  name: "Christmas",
  month: 12,
  durationDays: 1,
  description: "Nativity celebration across India.",
  traditions: "Midnight mass and cakes.",
  isNational: true,
  stateName: null,
};

const SEASONAL_ONLY: Festival = {
  id: "66666666-6666-4666-8666-666666666666",
  stateId: "st-ka",
  name: "Karaga",
  month: 4,
  durationDays: 1,
  description: "Traditional nocturnal procession in Bengaluru.",
  traditions: "Floral karaga procession.",
  isNational: false,
  stateName: "Karnataka",
};

test("boundary dates: detects exact boundary-day overlap and non-overlapping adjacent day", () => {
  const endOnStart = buildCalendarProposal(
    PONGAL,
    { startDate: "2027-01-12", endDate: "2027-01-14", city: "Madurai", state: "Tamil Nadu" },
    "keep_current_plan"
  );
  assert.equal(endOnStart.overlap.overlapKind, "boundary_day");
  assert.deepEqual(endOnStart.overlap.overlapDates, ["2027-01-14"]);

  const startOnEnd = buildCalendarProposal(
    PONGAL,
    { startDate: "2027-01-17", endDate: "2027-01-20", city: "Chennai", state: "Tamil Nadu" },
    "keep_current_plan"
  );
  assert.equal(startOnEnd.overlap.overlapKind, "boundary_day");
  assert.deepEqual(startOnEnd.overlap.overlapDates, ["2027-01-17"]);

  const dayBefore = buildCalendarProposal(
    PONGAL,
    { startDate: "2027-01-10", endDate: "2027-01-13", city: "Madurai", state: "Tamil Nadu" },
    "keep_current_plan"
  );
  assert.equal(dayBefore.overlap.overlapKind, "none");
  assert.deepEqual(dayBefore.overlap.overlapDates, []);
});

test("multi-day overlap extracts affected stop IDs and trip revision from an existing TripPlan", () => {
  const trip = {
    trip_id: "trip-pune-1",
    saved_trip_id: "saved-pune-99",
    destination: "Pune",
    start_date: "2027-09-05",
    end_date: "2027-09-08",
    itinerary: {
      summary: "Pune heritage",
      days: [
        {
          date: "2027-09-05",
          theme: "Old city",
          city: "Pune",
          morning: "Shaniwar Wada",
          afternoon: "Kasba",
          evening: "Laxmi Road",
          meals: ["Misal"],
          stops: [
            { name: "Shaniwar Wada", place_id: "place-sw-1", from_catalog: true, category: "heritage", lat: 18.52, lng: 73.85 },
            { name: "Dagdusheth Halwai", place_id: "place-dh-2", from_catalog: true, category: "temple", lat: 18.51, lng: 73.85 },
          ],
          estimated_cost: 1500,
          weather_note: "Warm",
        },
        {
          date: "2027-09-06",
          theme: "Forts",
          city: "Pune",
          morning: "Sinhagad",
          afternoon: "Khadakwasla",
          evening: "FC Road",
          meals: ["Pithla bhakri"],
          stops: [
            { name: "Sinhagad Fort", place_id: "place-sf-3", from_catalog: true, category: "fort", lat: 18.36, lng: 73.75 },
          ],
          estimated_cost: 1800,
          weather_note: "Breezy",
        },
      ],
    },
    meta: {
      model: "test",
      agents: [],
      generated_at: "2026-12-18T10:00:00Z",
      edit_count: 2,
      last_edited_at: "2026-12-18T12:00:00Z",
    },
  } as unknown as TripPlan;

  const visit = visitWindowFromTrip(trip, "Maharashtra");
  const proposal = buildCalendarProposal(GANESH, visit, "include_celebration");

  assert.equal(proposal.contractVersion, "d07-calendar-proposal-v1");
  assert.equal(proposal.eventId, GANESH.id);
  assert.equal(proposal.overlap.overlapKind, "multi_day_overlap");
  assert.deepEqual(proposal.overlap.overlapDates, [
    "2027-09-05",
    "2027-09-06",
    "2027-09-07",
    "2027-09-08",
  ]);
  assert.deepEqual(proposal.affectedStopIds, ["place-sw-1", "place-dh-2", "place-sf-3"]);
  assert.equal(proposal.tripRevision, "saved-pune-99:e2:2026-12-18T12:00:00Z");
  assert.equal(proposal.occurrence.status, "unconfirmed_lunar");
});

test("unrelated city produces no overlap and no itinerary changes", () => {
  const proposal = buildCalendarProposal(
    ONAM,
    { startDate: "2027-09-05", endDate: "2027-09-09", city: "Jaipur", state: "Rajasthan" },
    "include_celebration"
  );

  assert.equal(proposal.overlap.matchesLocation, false);
  assert.equal(proposal.overlap.overlapKind, "none");
  assert.deepEqual(proposal.affectedStopIds, []);
  assert.match(proposal.beforeAfterPreview.after[0], /No itinerary change needed/i);
});

test("conflicting sources preserve disagreement without collapsing dates and never infer closures", () => {
  // 2027-08-07 is only in the alternate source range for Teej (2027-08-06..07 vs 2027-08-05..06)
  const proposal = buildCalendarProposal(
    TEEJ,
    { startDate: "2027-08-07", endDate: "2027-08-09", city: "Jaipur", state: "Rajasthan" },
    "avoid_affected_areas"
  );

  assert.equal(proposal.occurrence.status, "conflicting_sources");
  assert.equal(proposal.occurrence.startDate, "2027-08-05");
  assert.equal(proposal.occurrence.alternateEndDate, "2027-08-07");
  assert.equal(proposal.overlap.overlapKind, "boundary_day");
  assert.deepEqual(proposal.overlap.overlapDates, ["2027-08-07"]);
  assert.ok(
    proposal.beforeAfterPreview.warnings.some((w) => /Conflicting date sources/i.test(w))
  );
  // Never infer a closure from a celebration
  assert.equal(proposal.accessEvidence.status, "no_confirmed_closure");
  assert.ok(
    proposal.beforeAfterPreview.warnings.some((w) => /No confirmed closures/i.test(w))
  );
});

test("seasonal-only festival flags uncertainty without inventing exact dates", () => {
  const proposal = buildCalendarProposal(
    SEASONAL_ONLY,
    { startDate: "2027-04-10", endDate: "2027-04-12", city: "Bengaluru", state: "Karnataka" },
    "keep_current_plan"
  );
  assert.equal(proposal.occurrence.status, "seasonal_month_only");
  assert.equal(proposal.occurrence.startDate, null);
  assert.equal(proposal.overlap.overlapKind, "seasonal_month_overlap");
  assert.ok(
    proposal.beforeAfterPreview.warnings.some((w) => /exact dates are unconfirmed/i.test(w))
  );
});

test("all three traveller choices produce distinct explained previews and respect confirmed access overrides", () => {
  const visit = {
    startDate: "2027-01-14",
    endDate: "2027-01-16",
    city: "Madurai",
    state: "Tamil Nadu",
    stops: [{ id: "stop-1", name: "Meenakshi Amman Temple", date: "2027-01-14", city: "Madurai" }],
  };
  const choices: TravellerChoice[] = [
    "include_celebration",
    "avoid_affected_areas",
    "keep_current_plan",
  ];
  const previews = choices.map((c) =>
    buildCalendarProposal(PONGAL, visit, c, {
      accessEvidenceOverride: {
        status: "confirmed_change",
        summary: "Masi streets around temple have morning procession diversions.",
        affectedAreas: ["Masi Streets"],
        source: "Madurai traffic advisory",
        verifiedAt: "2027-01-10",
      },
    })
  );

  assert.equal(previews[0].travellerChoice, "include_celebration");
  assert.equal(previews[1].travellerChoice, "avoid_affected_areas");
  assert.equal(previews[2].travellerChoice, "keep_current_plan");

  // Summaries and after-plans differ across all three choices
  assert.notEqual(previews[0].beforeAfterPreview.summary, previews[1].beforeAfterPreview.summary);
  assert.notEqual(previews[1].beforeAfterPreview.summary, previews[2].beforeAfterPreview.summary);
  for (const p of previews) {
    assert.ok(p.beforeAfterPreview.before.length > 0);
    assert.ok(p.beforeAfterPreview.after.length > 0);
    assert.ok(p.beforeAfterPreview.alternatives.length > 0);
    assert.equal(p.accessEvidence.status, "confirmed_change");
    assert.ok(p.beforeAfterPreview.warnings.some((w) => /Confirmed access notice/i.test(w)));
  }
});

test("calendar views support month, agenda year-wrap, city scope labels, state, trip dates, and empty results", () => {
  const catalog = [PONGAL, ONAM, GANESH, TEEJ, CHRISTMAS, SEASONAL_ONLY];

  // Agenda starting in December wraps Dec -> Jan -> Apr ...
  const agenda = filterFestivalsForCalendar(catalog, {
    mode: "agenda",
    month: null,
    state: null,
    city: null,
    referenceMonth: 12,
  });
  assert.equal(agenda[0].festival.name, "Christmas");
  assert.equal(agenda[1].festival.name, "Pongal");

  // City view distinguishes local venue vs statewide vs Pan-India
  const puneView = filterFestivalsForCalendar(catalog, {
    mode: "city",
    month: null,
    state: null,
    city: "Pune",
    cityState: "Maharashtra",
  });
  const ganeshEntry = puneView.find((e) => e.festival.name === "Ganesh Chaturthi");
  const xmasEntry = puneView.find((e) => e.festival.name === "Christmas");
  assert.equal(ganeshEntry?.matchScope, "city_venue");
  assert.equal(xmasEntry?.matchScope, "national");
  assert.equal(matchScopeLabel("statewide", "Maharashtra"), "Statewide · Maharashtra");
  assert.equal(puneView.some((e) => e.festival.name === "Onam"), false);

  // Trip dates view across Dec->Jan year boundary catches Christmas
  const decTrip = filterFestivalsForCalendar(catalog, {
    mode: "trip",
    month: null,
    state: null,
    city: null,
    tripWindow: { startDate: "2026-12-24", endDate: "2027-01-03", city: "Kochi", state: "Kerala" },
  });
  assert.deepEqual(
    decTrip.map((e) => e.festival.name),
    ["Christmas"]
  );

  // No events for quiet June dates in Nagaland
  const emptyTrip = filterFestivalsForCalendar(catalog, {
    mode: "trip",
    month: null,
    state: null,
    city: null,
    tripWindow: { startDate: "2027-06-10", endDate: "2027-06-12", city: "Kohima", state: "Nagaland" },
  });
  assert.deepEqual(emptyTrip, []);
});

test("date parsing rejects impossible calendar dates and guide preserves source & freshness", () => {
  assert.equal(parseIsoDate("2027-02-30"), null);
  assert.equal(parseIsoDate("not-a-date"), null);
  assert.equal(computeDateRangeOverlap("2027-05-10", "2027-05-05", "2027-05-01", "2027-05-20").overlaps, false);

  const guide = resolveFestivalGuide(PONGAL);
  assert.ok(guide.regionalFoods.length > 0);
  assert.ok(guide.etiquette.length > 0);
  assert.ok(guide.venues.length > 0);
  assert.ok(guide.sources.includes("catalog:festivals"));
  assert.equal(guide.freshness, "2026-12-18");
});
