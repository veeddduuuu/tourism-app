import assert from "node:assert/strict";
import test from "node:test";
import type { CatalogCity, HistoryEntry } from "../../services/contracts";
import { coordinates, matchStories, nearbyCity, pageOf, rememberSearch, validQuery } from "./catalog";

test("recent searches are trimmed, deduplicated case insensitively and bounded", () => {
  const saved = ["Pune", "Jaipur", "Dosa", "Kochi", "Diwali", "Goa", "Hampi", "Taj Mahal"];
  assert.deepEqual(rememberSearch(saved, " pune "), ["pune", ...saved.slice(1)]);
  assert.deepEqual(rememberSearch(saved, "  Sanchi  "), ["Sanchi", ...saved.slice(0, 7)]);
  assert.ok(validQuery(" Pune "));
  assert.equal(validQuery(" P "), false);
  assert.equal(validQuery("a".repeat(201)), false);
});

test("catalog coordinates retain valid decimals and omit missing or invalid pins", () => {
  assert.deepEqual(coordinates("18.5204", 73.8567), { lat: 18.5204, lng: 73.8567 });
  for (const invalid of [null, "", "  ", NaN, Infinity, 91]) assert.equal(coordinates(invalid, 73), null);
  assert.equal(coordinates(18, 181), null);
});

test("GPS suggests a nearby known city and leaves distant or inaccurate fixes unresolved", () => {
  const cities: CatalogCity[] = [
    { id: "mumbai", name: "Mumbai", stateName: "Maharashtra", lat: "19.076", lng: "72.8777", placeCount: 20 },
    { id: "pune", name: "Pune", stateName: "Maharashtra", lat: "18.5204", lng: "73.8567", placeCount: 12 },
    { id: "none", name: "Unlocated", stateName: null, lat: null, lng: null, placeCount: 1 },
  ];
  assert.equal(nearbyCity(cities, 18.52, 73.86, 50)?.id, "pune");
  assert.equal(nearbyCity(cities, 0, 0, 50), null);
  assert.equal(nearbyCity(cities, 18.52, 73.86, 12_000), null);
});

test("story search matches title, place and description and pages without overlap", () => {
  const entry: HistoryEntry = {
    id: "a", placeId: "taj", era: "medieval", year: 1632,
    eventTitle: "The marble monument", description: "Commissioned by Shah Jahan",
    placeName: "Taj Mahal", mediaUrl: null,
  };
  assert.deepEqual(matchStories([entry], "JAhan taj"), [entry]);
  assert.deepEqual(matchStories([entry], "Taj Delhi"), []);
  const variants = Array.from({ length: 9 }, (_, index) => ({ ...entry, id: String(index) }));
  assert.equal(pageOf(variants, 1).items.length, 8);
  assert.deepEqual(pageOf(variants, 2).items.map(item => item.id), ["8"]);
  assert.equal(pageOf(variants, 2).total, 9);
});
