import assert from "node:assert/strict";
import test from "node:test";
import { matchesRegion, regionNames } from "./regions";

test("the list includes every outline and catalog region once", () => {
  const map = [{ name: "Dadra & Nagar Haveli" }, { name: "Kerala" }];
  const catalog = [{ name: "Kerala" }, { name: "Lakshadweep" }];
  assert.deepEqual(regionNames(map, catalog), ["Dadra & Nagar Haveli", "Kerala", "Lakshadweep"]);
  assert.deepEqual(regionNames(map, []), ["Dadra & Nagar Haveli", "Kerala"]);
});

test("region filters accept case, spaces, partial names and both spellings of and", () => {
  assert.ok(matchesRegion("Andaman & Nicobar", "  Andaman  AND Nicobar "));
  assert.ok(matchesRegion("Dadra & Nagar Haveli", "dadra&nagar"));
  assert.ok(matchesRegion("Arunachal Pradesh", "ARUN"));
  assert.ok(matchesRegion("Kerala", " "));
  assert.equal(matchesRegion("Kerala", "and"), false);
});
