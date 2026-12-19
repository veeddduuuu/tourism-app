import assert from "node:assert/strict";
import { test } from "node:test";
import { cardKey, coordinates, distanceKm, indiaTime, rankFeed, scopeLabel, validRange, weekendDates,
  type FeedCard, type FeedContext } from "./feed";

const ctx: FeedContext = {
  view: "For you", day: "2026-12-18", hour: 9, revision: 0,
  radiusKm: 50, interests: [], savedOnly: false, saved: [], savedTopics: [],
  feedback: { hidden: [], visited: [], interactions: {} },
};
const pune = { kind: "city", city: "Pune", state: "Maharashtra" } as const;
const maharashtra = { kind: "state", state: "Maharashtra" } as const;
const card = (sourceId: string, overrides: Partial<FeedCard> = {}): FeedCard => ({
  kind: "daily", sourceId, title: sourceId, scope: pune, topics: ["History"],
  action: { label: "Explore", href: "/search" }, source: { label: "the catalog" }, ...overrides,
});
const keys = (items: ReturnType<typeof rankFeed>) => items.map(item => cardKey(item.card));

test("local midnight and weekend dates use India time independently of the device", () => {
  assert.deepEqual(indiaTime(new Date("2026-12-18T18:29:59Z")), { day: "2026-12-18", hour: 23 });
  assert.deepEqual(indiaTime(new Date("2026-12-18T18:30:00Z")), { day: "2026-12-19", hour: 0 });
  assert.deepEqual(weekendDates("2026-12-18"), { start: "2026-12-19", end: "2026-12-20" });
  assert.deepEqual(weekendDates("2026-12-20"), { start: "2026-12-19", end: "2026-12-20" });
  assert.equal(validRange({ start: "2026-02-30", end: "2026-03-03" }), false);
  assert.equal(validRange({ start: "2026-03-04", end: "2026-03-03" }), false);
});

test("eligibility removes expired, undated, unavailable, dismissed and manually visited cards", () => {
  const cards = [
    card("expired", { kind: "event", validity: { start: "2026-12-01", end: "2026-12-17" } }),
    card("today", { kind: "event", validity: { start: "2026-12-17", end: ctx.day } }),
    card("future", { kind: "event", validity: { start: "2026-12-19", end: "2026-12-20" } }),
    card("undated", { kind: "event" }),
    card("unpublished", { unavailable: true }),
    card("hidden"),
    card("visited", { placeId: "visited" }),
    card("evergreen"),
  ];
  const result = rankFeed(cards, { ...ctx, dates: { start: ctx.day, end: ctx.day },
    feedback: { hidden: ["daily:hidden"], visited: ["visited"], interactions: {} } });
  assert.deepEqual(new Set(keys(result)), new Set(["event:today", "daily:evergreen"]));
});

test("Nearby orders coordinate-backed cards by distance and only includes unpinned events verified for that city", () => {
  const origin = { lat: 18.52, lng: 73.85 };
  const event = { kind: "event", validity: { start: ctx.day, end: ctx.day } } as const;
  const result = rankFeed([
    card("far", { coordinates: { lat: 19.0, lng: 73.85 } }),
    card("nearest", { coordinates: { lat: 18.524, lng: 73.85 } }),
    card("near", { coordinates: { lat: 18.58, lng: 73.85 } }),
    card("no-location"), card("city-event", event), card("state-event", { ...event, scope: maharashtra }),
  ], { ...ctx, view: "Nearby", origin, city: "Pune", state: "Maharashtra", radiusKm: 10 });
  assert.deepEqual(keys(result), ["daily:nearest", "daily:near", "event:city-event"]);
  assert.equal(scopeLabel(maharashtra), "Maharashtra · State");
  assert.equal(coordinates("", "73.85"), undefined);
  assert.equal(coordinates("not a number", "73.85"), undefined);
  assert.equal(distanceKm(origin, origin), 0);
});

test("Weekend counts catalog outing ideas within its radius and only overlapping events", () => {
  const dates = weekendDates(ctx.day);
  const result = rankFeed([
    card("outing", { kind: "escape", coordinates: { lat: 18.62, lng: 73.85 } }),
    card("daily", { coordinates: { lat: 18.61, lng: 73.85 } }),
    card("passed", { kind: "event", validity: { start: ctx.day, end: ctx.day } }),
    card("opening-day", { kind: "event", validity: { start: dates.end, end: "2026-12-21" } }),
  ], { ...ctx, view: "Weekend", city: "Pune", state: "Maharashtra", origin: { lat: 18.52, lng: 73.85 }, dates });
  assert.deepEqual(new Set(keys(result)), new Set(["escape:outing", "event:opening-day"]));
});

test("stable daily cover rotates at midnight and on explicit refresh independent of response order", () => {
  const cards = ["a", "b", "c", "d"].map(id =>
    card(id, { media: { image: 0, alt: id } }));
  const start = keys(rankFeed(cards, ctx));
  assert.deepEqual(start, keys(rankFeed([...cards].reverse(), ctx)));
  assert.notEqual(start[0], keys(rankFeed(cards, { ...ctx, day: "2026-12-19" }))[0]);
  assert.notEqual(start[0], keys(rankFeed(cards, { ...ctx, revision: 1 }))[0]);
});

test("deduplicates the same place across formats, mixes kinds and keeps paging repeat-free", () => {
  const records = Array.from({ length: 20 }, (_, i) => card(String(i), { placeId: String(i) }));
  records.push(
    card("saved-variant", { placeId: "2", kind: "saved" }),
    card("dish", { kind: "taste", scope: maharashtra, topics: ["Food"] }),
    card("comparison", { kind: "comparison" }),
    card("short-film", { kind: "video" }),
    card("garment", { kind: "threads" }),
  );
  const result = rankFeed(records, { ...ctx, saved: ["2"] });
  assert.equal(result.find(item => item.card.placeId === "2")?.card.kind, "saved");
  assert.equal(new Set([...keys(result.slice(0, 8)), ...keys(result.slice(8))]).size, result.length);
  for (let i = 2; i < 10; i += 1) {
    assert.ok(new Set(result.slice(i - 2, i + 1).map(item => item.card.kind)).size > 1);
  }
  const saved = rankFeed(records, { ...ctx, savedOnly: true, saved: ["2"] });
  assert.deepEqual(keys(saved), ["place:2"]);
});

test("rain, interests, saved topics, travel stage and sparse sources influence ranking with explanations", () => {
  const cards = [
    card("garden", { topics: ["Nature"], setting: "outdoors", dayPart: "morning" }),
    card("museum", { topics: ["History"], setting: "indoors" }),
    card("breakfast", { kind: "taste", topics: ["Food"], dayPart: "morning", scope: maharashtra }),
  ];
  let result = rankFeed(cards, { ...ctx, rain: true, interests: ["History"] });
  assert.equal(result[0].card.sourceId, "museum");
  assert.match(result[0].reason, /rainy forecast/);
  result = rankFeed(cards, { ...ctx, interests: ["Food"], savedTopics: ["Food"], saved: ["outside-pool"], trip: {
    destinations: ["Maharashtra"], phase: "preparing", dates: weekendDates(ctx.day),
  } });
  assert.equal(result[0].card.sourceId, "breakfast");
  assert.ok(Number.isFinite(rankFeed([card("alone")], ctx)[0].score));
  assert.deepEqual(rankFeed([], ctx), []);
});

test("India keeps private cards out and respects a region filter", () => {
  const cards = [
    card("memory", { kind: "memory", scope: { kind: "private" } }),
    card("challenge", { kind: "passport", scope: { kind: "private" } }),
    card("pune"), card("regional", { kind: "taste", scope: maharashtra }),
    card("elsewhere", { scope: { kind: "state", state: "Tamil Nadu" } }),
  ];
  assert.equal(rankFeed(cards, ctx).length, 5);
  assert.deepEqual(new Set(keys(rankFeed(cards, { ...ctx, view: "India", regionStates: ["Maharashtra"] }))),
    new Set(["daily:pune", "taste:regional"]));
});
