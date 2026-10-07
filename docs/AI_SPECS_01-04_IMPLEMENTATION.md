# AI specs 01–04 — implementation notes

Covers Spec 01 (grounded trip planner), 02 (catalog-grounded stories), 03 (weather reroute) and 04 (conversational trip editor) from [`AAROH_AI_and_Content_Specs.md`](./AAROH_AI_and_Content_Specs.md). All four use plain SQL retrieval against the ingested catalog — no embeddings, no pgvector.

Run the catalog ingest first (`docs/CONTENT_INGEST.md`). With an empty catalog everything still works, it just falls back (and says so).

## Shared retrieval

`apps/backend/src/services/catalog.ts`

- `resolveCatalogScope(destination)` turns a destination string into catalog cities: exact city names first (`"Jaipur"`, `"Jaipur, Udaipur"`), then a state name (`"Rajasthan"` → all its allowlisted cities), then a fuzzy "city name appears in the text" match.
- `retrieveCatalogPlaces(scope, { limit })` returns compact rows (id, name, category, city, lat/lng, rating, brief cut to ~160 chars). Rows with a brief and coordinates rank first, then rating. Multi-city scopes are filled round-robin so one city can't take the whole budget.
- Every row gets a short ref (`P1`, `P2`, …) for prompts. Models copy short refs much more reliably than UUIDs.

`catalogMatch.ts` holds the pure helpers (name normalisation + matching, brief truncation) so they can be unit tested without a DB.

## Spec 01 — Grounded trip planner

Flow: **retrieve → inject → generate → resolve**

1. `orchestrator.loadCatalog()` runs in parallel with the weather / travel / safety agents and puts up to `TRIP_PLANNER_CATALOG_LIMIT` (default 24) places for the destination into `TripMemory.catalog`.
2. The itinerary agent prompt gets a `CATALOG` block (`ref | name | category | city | brief`) and a rule: build days from those places, copy names exactly into `places[]`, put their refs in `place_refs[]`, and never put a ref on an improvised place.
3. After every itinerary run (including budget revise passes) `grounding.ts` resolves each day's places server-side: refs first, then normalised name matching. Each day gets `stops[]`:

   ```json
   { "name": "Amber Fort", "place_id": "…uuid…", "from_catalog": true, "category": "fort", "lat": 26.98, "lng": 75.85 }
   ```

   Improvised stops come back with `from_catalog: false` and `place_id: null` — that is the "non-catalog" flag. `place_refs` is stripped before the response.
4. `meta.grounding` reports the metric and the same line is logged:

   ```
   [trip-planner] <trip_id> Jaipur: 7/8 stops from catalog (catalog=24, scope=Jaipur)
   ```

Weather / safety / budget / critic agents are unchanged. If retrieval fails (DB down) the plan is generated ungrounded and the failure is noted in the memory log — it never fails the request. Set `TRIP_PLANNER_GROUNDING=off` to disable.

The schema change is additive (`stops` defaults to `[]`), so older saved trips still parse. In the app, catalog stops show a ✓ on the day card and the overview shows "📚 x/y stops from Aaroh".

## Spec 02 — Catalog-grounded stories

`GET /api/ai/story?state=|city=|place=` keeps its response shape (`title`, `monument`, `narration`, `audioUrl`) and adds `grounded`, `sources[]` and `notice`.

- `retrieveStoryContext()` pulls up to 6 places with a usable `history_brief` and up to 6 `history_entries` for the state / city / place.
- The grounded prompt only allows facts from that block, asks for `monument` copied from the place list and `sources` as refs.
- `storyGrounding.finalizeGroundedStory()` enforces it after the model replies: `monument` is snapped to a catalog place (or the first place named in the narration), and `sources` only keep refs that were actually retrieved.
- **Empty catalog:** the old ungrounded story is still returned, but with `grounded: false` and a `notice` saying it is AI-imagined. The story screen shows that notice; grounded stories list their sources under the narration.
- Cache key is `story:v2:<label>:<content version>`, where the version is a hash of the retrieved row ids + `updated_at`. Re-ingesting a place changes the key, so stale stories are not served. The existing `aiLimiter` is unchanged.

The place hub story (`GET /ai/place-hub`) uses the same grounding with the places/history rows it already loads.

## Spec 03 — Weather reroute brain

`POST /api/ai/trip/weather-alternatives`

```jsonc
// either a saved trip…
{ "trip_id": "<ai_trips.id or plan trip_id>", "date": "2026-10-12" }   // or "day_index": 1
// …or an inline day payload
{ "destination": "Udaipur", "day": { "date": "2026-10-12", "city": "Udaipur", "morning": "Boat ride on Lake Pichola", "stops": [] } }
// optional: "assume_bad_weather": true  (demo/testing override, labeled in the response)
```

Steps:

1. City → catalog city (its coordinates), falling back to the existing geocoder.
2. Live Open-Meteo forecast for that date via the existing weather tool. A day is **weather-stressed** when any of these hold:
   - precipitation probability ≥ **50%** (more likely than not to rain at some point),
   - WMO code is rain / showers / thunderstorm / snow,
   - daytime high ≥ **40 °C** (common in north India; long outdoor stretches are a bad idea).

   No live data (past date or beyond the ~16-day horizon) → not stressed and no swaps, unless `assume_bad_weather` is set. The response says which (`weather.source`: `open-meteo` | `assumed` | `unavailable`).
3. Outdoor-leaning activities are detected from the slot text (boat, lake, trek, sunset, ghats, bazaar, …) and from catalog stops in `nature` / `beach` / `hill`.
4. Candidates: catalog places with indoor / covered / flexible categories near the day's city, excluding stops already on that day.

   | category | weight | why |
   |---|---|---|
   | museum | 1.0 | fully indoors |
   | temple | 0.85 | halls and courtyards are mostly covered |
   | fort | 0.6 | palace halls / fort interiors are covered, ramparts are not |
   | heritage | 0.5 | palaces, tombs, stepwells — mixed |
   | other | 0.3 | unknown, last resort |

   `nature`, `beach` and `hill` are never suggested. Score = 0.6 × category weight + 0.25 × proximity + 0.15 × rating.

   **Radius:** 15 km around the city centre first (covers the old city + usual sights of the allowlisted tourist cities without sending people across a metro in the rain). If fewer than 3 hits, widen once to 30 km. Places in the same city without coordinates are kept with a null distance so a coordinate-poor catalog still yields options.
5. The LLM ranks the top 10 candidates and writes a one-line reason + which activity it replaces. Only refs from the candidate list are accepted. Every reason is checked to mention the weather and the place type (prefixed/suffixed if the model skipped it). If the LLM is unavailable, the catalog score order is used (`ranking: "deterministic"`).
6. Always 3 alternatives: catalog places first, then a regional dish from the food catalog (`kind: "food"`), then clearly labeled generic ideas (`kind: "fallback"`, `from_catalog: false`).

Nothing is rewritten automatically — the app shows the options on a "Rain plan" screen opened from each day card.

## Spec 04 — Conversational trip editor

`POST /api/ai/trip/:id/edit` with `{ "message": "make day 2 lighter" }` · `GET /api/ai/trip/:id/chat`

`:id` may be the `ai_trips.id` or the planner's `trip_id`. Same ownership rule as `GET /ai/trip/:id`: a trip with a `user_id` is only visible/editable with that user's token. Anonymous plans are saved through the existing `POST /trips` the first time the user edits them.

### Patch schema

The model never returns a new trip. It returns:

```jsonc
{
  "status": "applied" | "clarify" | "refuse" | "needs_regen",
  "reply": "Day 2 is lighter now.",
  "days": [                          // only changed days, only changed fields
    { "day_index": 1, "afternoon": "Rest at the haveli", "places": ["Albert Hall Museum"], "estimated_cost": 2500 }
  ],
  "reorder": [2, 1, 0],              // optional: old day indexes in new order; dates stay put
  "budget_note": "…",                // optional, appended to budget.suggestions
  "regen_instruction": "…"           // only with needs_regen
}
```

Allowed day fields: `theme`, `city`, `morning`, `afternoon`, `evening`, `meals`, `places`, `estimated_cost`, `weather_note`. Anything else (e.g. `date`) is stripped. This covers the five intents in the acceptance criteria: pace (rewrite slots / fewer places), interest mix (swap places), cut cost (`estimated_cost` + cheaper slot text), swap day theme (`theme` or `reorder`), remove stop (`places` + rewritten slot).

### Apply

1. Zod parse (the planner LLM wrapper retries once with the validation error).
2. `validatePatch`: day indexes in range and unique, costs finite and ≥ 0, `reorder` a full permutation, "applied" must change something.
3. `applyPatch` works on a copy, re-grounds changed days against the catalog (kept stops keep their `place_id` even if retrieval is down), and re-parses the itinerary with the planner's own `itineraryPlanSchema`.
4. Budget is recomputed with the planner's `reconcileBudget`. If the edit would push the total over the trip's cap, nothing is applied and the assistant asks instead.
5. Persist in one `UPDATE … WHERE id = ? AND generated_itinerary = <the JSON we read>`. Trip metadata (`trip_id`, dates, travel, hotels, budget cap) is carried over unchanged; `meta.edit_count` / `meta.last_edited_at` are bumped. The packing list is cleared because it was built for the old itinerary.

The response has `before` / `after` for the changed days plus the full updated plan; the chat screen shows them as before/after cards.

### Hard edits

For "make it a food trip" style requests the model returns `needs_regen`. The server then re-runs **only the itinerary agent** on the saved weather/safety/travel/hotels context with the instruction (`mode: "itinerary_regen"`), forces the original dates back on, enforces the budget cap and logs:

```
[trip-editor] <id>: partial regen (itinerary only): <instruction>
```

If the regen changes the number of days, nothing is applied and the assistant asks for a smaller change. Set `TRIP_EDITOR_REGEN=off` to turn regen into a "please re-plan" reply.

### Failure modes

| case | result | stored JSON |
|---|---|---|
| model output fails the schema twice | 422 `Edit rejected` | untouched |
| patch fails `validatePatch` (bad index, negative cost, bad reorder) | 422 `Edit rejected` | untouched |
| edit would exceed the budget cap | 200, `status: "clarify"` | untouched (chat turn saved) |
| `clarify` / `refuse` (e.g. "make it -2 days", change dates) | 200 | untouched (chat turn saved) |
| trip changed by another request in between | 409 `Edit conflict` | the other write wins |
| no `GROQ_API_KEY` / Groq rate limit | 503 / 429 | untouched |
| trip owned by someone else | 404 | — |

Chat history lives in the new `ai_trips.chat_history` column (last 20 turns; the last 6 go into the prompt). Migration: `apps/backend/drizzle/0002_trip_chat_history.sql` (`npm run db:push` also works).

## New endpoints

| method | path | limiter |
|---|---|---|
| POST | `/api/ai/trip/weather-alternatives` | `tripAssistLimiter` (30 / 15 min) |
| POST | `/api/ai/trip/:id/edit` | `tripAssistLimiter` |
| GET | `/api/ai/trip/:id/chat` | — |

`/api/ai/trip/plan` and `/api/ai/story` keep their paths and limiters; their responses only gained fields.

## Env flags (all optional)

```bash
TRIP_PLANNER_GROUNDING=off      # disable catalog grounding in the planner
TRIP_PLANNER_CATALOG_LIMIT=24   # places injected into the itinerary prompt
TRIP_EDITOR_REGEN=off           # no itinerary-only regen for hard edits
```

## Tests

`cd apps/backend && npm test` — unit tests (node:test) for name matching / grounding, the patch validator and applier (including the five edit intents), the weather rules and alternative builder, and story monument/source enforcement. No DB or API key needed.
