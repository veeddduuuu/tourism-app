import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBeforeYouGoBriefing } from "./tripBriefing";
import type { Place, PlaceHub, TripPlan } from "../services/contracts";

function samplePlan(): TripPlan {
  return {
    trip_id: "trip-jaipur-brief",
    destination: "Jaipur",
    start_date: "2026-11-05",
    end_date: "2026-11-06",
    summary: "Jaipur heritage weekend",
    request: {
      destination: "Jaipur",
      start_date: "2026-11-05",
      end_date: "2026-11-06",
      budget: { amount: 30000, currency: "INR" },
      travelers: 2,
      preferences: {
        pace: "moderate",
        interests: ["food", "heritage"],
        constraints: { food: "Vegetarian" },
      },
    },
    weather: {
      summary: "Dry and sunny",
      daily: [{ date: "2026-11-05", condition: "Clear", high_c: 29, low_c: 16, precipitation_chance: 5, notes: "" }],
      alerts: [],
      packing_tips: ["Light cotton layers for midday and a shawl for cool evenings."],
      source: "open-meteo",
    },
    safety: {
      summary: "Low risk",
      risk_level: "low",
      safe_to_visit: true,
      concerns: [],
      recommendations: ["Carry cash in small notes for local auto-rickshaws and bazaars."],
      headlines: [],
      sources_note: "",
    },
    travel: {
      summary: "Train from Delhi",
      to_destination: [],
      local_transport: [],
      tips: ["Pre-book morning fort entry slots online when available."],
    },
    hotels: { summary: "Bani Park", recommendations: [] },
    itinerary: {
      summary: "2 days",
      days: [
        {
          date: "2026-11-05",
          theme: "Forts & Old City",
          city: "Jaipur",
          morning: "Amber Fort",
          afternoon: "Hawa Mahal",
          evening: "Birla Mandir",
          meals: ["Dal Baati Churma"],
          places: ["Amber Fort", "Hawa Mahal", "Birla Mandir"],
          stops: [
            { name: "Amber Fort", place_id: "place-amber", from_catalog: true, category: "fort", lat: 26.9855, lng: 75.8513 },
            { name: "Birla Mandir", place_id: "place-birla", from_catalog: true, category: "temple", lat: 26.892, lng: 75.815 },
          ],
          estimated_cost: 4500,
          weather_note: "",
        },
      ],
    },
    budget: {
      travel: 2000,
      lodging: 6000,
      food: 2250,
      activities: 2250,
      misc: 0,
      total: 12500,
      currency: "INR",
      within_budget: true,
      variance: -17500,
      suggestions: [],
    },
    critique: { overall_score: 9, strengths: [], issues: [], revised_priorities: [] },
    meta: { model: "test", agents: ["itinerary"], generated_at: "2026-10-20T00:00:00Z" },
  };
}

test("before-you-go briefing assembles up to 3 phrases, 2 customs, story, dish, photo suggestion and practical tip from real data", () => {
  const plan = samplePlan();
  const catalog = new Map<string, Place>([
    [
      "place-amber",
      {
        id: "place-amber",
        name: "Amber Fort",
        category: "fort",
        lat: 26.9855,
        lng: 75.8513,
        rating: 4.7,
        entryFee: 100,
        timings: "08:00-17:30",
        historyBrief: "Built in sandstone and marble overlooking Maota Lake in Amer.",
        images: [],
        wikipediaUrl: "https://en.wikipedia.org/wiki/Amber_Fort",
        cityId: "c1",
        cityName: "Jaipur",
        stateId: "s1",
        stateName: "Rajasthan",
        attribution: {
          text: "Wikipedia",
          url: "https://en.wikipedia.org/wiki/Amber_Fort",
          license: "CC BY-SA 4.0",
          licenseUrl: null,
          imageCredit: null,
        },
      },
    ],
  ]);

  const placeHub: PlaceHub = {
    city: "Jaipur",
    place: null,
    destination: "Jaipur",
    date: "2026-11-05",
    resolved: { cityId: "c1", cityName: "Jaipur", stateId: "s1", stateName: "Rajasthan", placeId: null, placeName: null },
    story: {
      title: "Pink City Stonework",
      monument: "Hawa Mahal",
      narration: "Commissioned in 1799 with 953 jharokha windows.",
      audioUrl: null,
      cached: true,
      grounded: true,
      sources: [{ type: "place", id: "place-amber", title: "Amber Fort" }],
    },
    foods: [
      { id: "food-dal", name: "Dal Baati Churma", category: "veg", description: "Baked wheat balls served with spiced lentils.", imageUrl: null, stateName: "Rajasthan" },
    ],
    relatedPlaces: [],
    history: [],
    festivals: [
      { id: "fest-teej", name: "Teej", month: 8, description: "Monsoon festival in Jaipur.", traditions: "Swings, songs and traditional ghewar sweets.", isNational: false, stateName: "Rajasthan" },
    ],
    outfits: [],
  };

  const curated = new Map([
    [
      "place-amber",
      {
        place: "Amber Fort",
        author: "Wikimedia Contributor",
        license: "CC BY-SA 4.0",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Amber_Fort.jpg",
        image: 1,
      },
    ],
  ]);

  const briefing = buildBeforeYouGoBriefing({
    plan,
    dayIndex: 0,
    catalogPlaces: catalog,
    placeHub,
    curatedById: curated,
  });

  assert.equal(briefing.phrases.length, 3);
  assert.equal(briefing.phrases[2].id, "vegetarian");
  assert.equal(briefing.customs.length, 2);
  assert.equal(briefing.customs[0].verified, true);
  assert.equal(briefing.story?.title, "Pink City Stonework");
  assert.equal(briefing.story?.grounded, true);
  assert.equal(briefing.dish?.id, "food-dal");
  assert.equal(briefing.dish?.verified, true);
  assert.equal(briefing.photoSuggestion?.placeName, "Amber Fort");
  assert.match(briefing.photoSuggestion?.credit ?? "", /CC BY-SA 4\.0/);
  assert.equal(briefing.practicalTip?.source, "Trip travel plan");
});

test("before-you-go briefing stays truthful when PlaceHub and catalog data are absent", () => {
  const plan = samplePlan();
  plan.itinerary.days[0].meals = [];
  plan.travel.tips = [];
  plan.safety.recommendations = [];
  const briefing = buildBeforeYouGoBriefing({ plan, dayIndex: 0 });
  assert.equal(briefing.phrases.length, 3);
  assert.equal(briefing.story, null);
  assert.equal(briefing.dish, null);
  assert.equal(briefing.practicalTip?.verifiedForecast, true);
  assert.equal(briefing.practicalTip?.source, "Saved Open-Meteo forecast");
});
