import assert from "node:assert/strict";
import test from "node:test";
import type { Place } from "../../services/contracts";
import { hubLink, matchPlaceName, readPlaceContext, readPlaceTab } from "./placeContext";
import { addPlaceToDraft } from "./tripDraft";

const jaipur: Place = {
  id: "17d67cd8-4d34-412f-9e76-7f400f1df1f5",
  name: "City Palace",
  cityName: "Jaipur",
  stateName: "Rajasthan",
  cityId: null,
  stateId: null,
  category: "heritage",
  lat: null,
  lng: null,
  rating: null,
  entryFee: null,
  timings: null,
  historyBrief: null,
  images: [],
  wikipediaUrl: null,
};
const udaipur = { ...jaipur, id: "cb581507-dea6-4310-aabc-b96aa60229e8", cityName: "Udaipur" };

test("canonical route IDs and legacy tabs preserve the place and visit context", () => {
  const date = "2027-01-10";
  assert.deepEqual(readPlaceContext({
    ...hubLink(jaipur, date, "nearby").params,
    id: [jaipur.id.toUpperCase(), udaipur.id],
  }), { id: jaipur.id, place: jaipur.name, city: jaipur.cityName, destination: jaipur.stateName, date });
  assert.equal(readPlaceContext({ place: udaipur.id }).id, udaipur.id);
  for (const [param, tab] of [["explore", "nearby"], ["story", "stories"], ["chat", "chat"], ["wear", "wear"]]) {
    assert.equal(readPlaceTab([param]), tab);
  }
});

test("duplicate names, partial names and off-scope matches require a choice", () => {
  assert.deepEqual(matchPlaceName([jaipur, udaipur], { place: "City Palace" }),
    { kind: "choose", places: [jaipur, udaipur] });
  assert.deepEqual(matchPlaceName([jaipur], { place: "City Palace", city: "Udaipur" }),
    { kind: "choose", places: [jaipur] });
  assert.deepEqual(matchPlaceName([jaipur], { place: "Palace", city: "Jaipur" }),
    { kind: "choose", places: [jaipur] });
});

test("itinerary locality disambiguates exact names", () => {
  assert.deepEqual(matchPlaceName([udaipur, jaipur], { place: "CITY  PALACE", city: "Jaipur, Rajasthan", destination: "India" }),
    { kind: "place", place: jaipur });
});

test("planner handoff retains existing constraints, adds each place once and protects another destination", () => {
  const first = addPlaceToDraft(jaipur, null, true);
  assert.equal(first.kind, "ready");
  if (first.kind !== "ready") return;
  assert.equal(first.draft.destination, "Jaipur, Rajasthan");
  assert.equal(first.draft.pace, "relaxed");

  const draft = { ...first.draft, budget: 27500, constraints: { avoid: "Long walks", mustVisit: "Hawa Mahal" } };
  const second = addPlaceToDraft(jaipur, draft, false);
  assert.equal(second.kind, "ready");
  if (second.kind !== "ready") return;
  assert.equal(second.draft.budget, 27500);
  assert.deepEqual(second.draft.constraints, { avoid: "Long walks", mustVisit: "Hawa Mahal\nCity Palace" });
  assert.deepEqual(addPlaceToDraft(jaipur, second.draft, false), { kind: "included", draft: second.draft });
  assert.equal(addPlaceToDraft(udaipur, second.draft, false).kind, "different-destination");
  assert.equal(addPlaceToDraft(jaipur, { ...draft, constraints: { mustVisit: "a".repeat(299) } }, false).kind, "full");
});

test("state-wide drafts distinguish places with the same name in different cities", () => {
  const initial = addPlaceToDraft(jaipur, null, false);
  assert.equal(initial.kind, "ready");
  if (initial.kind !== "ready") return;
  const draft = {
    ...initial.draft, destination: "Rajasthan", constraints: { mustVisit: "City Palace (Jaipur)" },
  };
  const result = addPlaceToDraft(udaipur, draft, false);
  assert.equal(result.kind, "ready");
  if (result.kind !== "ready") return;
  assert.equal(result.draft.constraints?.mustVisit, "City Palace (Jaipur)\nCity Palace (Udaipur)");
});
