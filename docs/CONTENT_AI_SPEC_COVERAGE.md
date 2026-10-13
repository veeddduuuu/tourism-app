# Content DB & AI/RAG specs: coverage

This maps each point in the 14-page review "Aaroh: Content Database & AI/RAG Feature Specs (technical and product analysis)" to the code, and records what was measured on 2026-10-13. The review covers the ingest spec ([`CONTENT_DB_INGEST_SPEC.md`](./CONTENT_DB_INGEST_SPEC.md)) and AI specs 01–04 ([`AAROH_AI_and_Content_Specs.md`](./AAROH_AI_and_Content_Specs.md)). How specs 01–04 work is in [`AI_SPECS_01-04_IMPLEMENTATION.md`](./AI_SPECS_01-04_IMPLEMENTATION.md); how to run ingest is in [`CONTENT_INGEST.md`](./CONTENT_INGEST.md).

## Measured results

| Check | Before | After | How to rerun |
|---|---|---|---|
| Catalog report (ingest acceptance 1–4) | 11/12 on the live catalog: Ana Sagar Lake filed under Pushkar, nearer Ajmer | 12/12 | `npm run catalog:report` |
| Retrieval eval (13 destination queries) | 8/13 passed, landmark recall 16/24 (67%) | 13/13, 24/24 (100%) | `npm run eval:retrieval` |
| Planner grounding (Spec 01, real Groq `openai/gpt-oss-20b`) | n/a | Jaipur 9/10 stops from catalog (90%), Varanasi 6/6 (100%), New Delhi 11/12 (92%); target 60% | `npm run eval:grounding` |
| Backend unit tests | 25 (specs 01–04 work) | 48 | `npm test` |

"After" was measured on a copy of the catalog where the places job was re-run for Jaipur, New Delhi, Varanasi, Amritsar, Ajmer and Pushkar with the fixes below. **The live Neon catalog has not been re-ingested yet.** Run the migration and the places job there (see [Rollout](#rollout)).

Before the fixes, the retrieval eval found that Jaipur had no Amber Fort or Jantar Mantar, New Delhi had none of Red Fort, Qutb Minar, India Gate or Humayun's Tomb, Varanasi had no ghats, and Amritsar had no Golden Temple. Those places were missing from the catalog entirely, not just ranked low.

## Part I: content ingestion (review §3)

| Review item | Status | Where |
|---|---|---|
| Stable external ids + unique constraints, upserts, idempotent re-runs (§3.2, §3.5) | Already in place upstream; checked by the report | `src/ingest/jobs/*`, `catalog:report` "no duplicate external ids" |
| Provenance: source + updated time (§3.2, §10) | Already in place; report checks coverage | `source`, `updated_at` columns |
| Attribution / licensing metadata (§10) | **Added.** Place detail returns `attribution` (Wikipedia CC BY-SA 4.0 credit + link, Commons image credit), and the app shows it | `src/services/attribution.ts`, `GET /places/:id`, `app/destination/[id].tsx` |
| Controlled categories (§3.2) | Report checks the set | `catalog:report` |
| Noisy Wikidata results → caps + type filters (§3.8) | **Fixed.** Several class ids in `category.ts` pointed at unrelated items ("waterfall" was a roller coaster, "gurdwara" a Spanish church, "stepwell" a speed skater, "temple" a grape variety). All 39 now match their labels. `npm run ingest:check-classes` verifies them against Wikidata | `src/ingest/category.ts`, `src/ingest/checkClasses.ts` |
| Relevance over volume (§3.1) | **Fixed.** The Wikidata query took an unordered `LIMIT`, so dense cities got an arbitrary sample. It now orders by sitelink count (number of Wikipedia editions), the per-city cap keeps the most notable places, and the count is stored as `places.importance` | `src/ingest/clients/wikidata.ts`, `jobs/places.ts`, migration `0003_place_importance.sql` |
| Wrong city assignment → distance checks; test overlapping regions (§3.8) | **Fixed.** A place goes to the nearest allowlisted city among those whose radius covers it (Pushkar/Ajmer and Rishikesh/Haridwar overlap). Existing misfiled rows are moved on the next run, and the report flags any left | `src/ingest/assign.ts` (+ tests), `catalog:report` |
| Monitor share of discovered records passing quality checks (§3.8) | **Added.** Per-city funnel: discovered → in radius → nearer another city → picked → no article / enrichment failed → kept | places job log + `.cache/ingest-places-report.json` |
| Record failed enrichment for safe retries (§3.8) | **Added.** Failed Wikipedia batches are now counted as `failed` (not `skipped`) and listed. They are never cached, so the next run retries exactly those | same report file |
| Acceptance criteria as measurable checks (§3.7) | **Added** with proposed thresholds (below) | `npm run catalog:report` (exit 1 on failure) |
| Dry run, rate limits, backoff, cache (§3.5) | Already in place. Fixed: the Wikipedia cache was written to `src/.cache/` instead of the gitignored `apps/backend/.cache/` | `src/ingest/clients/wikipedia.ts` |

### Product surfaces use the catalog (review §3.6, ingest acceptance #5)

| Surface | Before | Now |
|---|---|---|
| Map | State outlines only; no place coordinates used | Selecting a state zooms in and plots its catalog places at their real lat/lng (same projection as the SVG); tap a dot to open the place |
| Place detail | Brief + first image | Adds "Nearby in Aaroh" (nearest catalog places within 10 km) and the Wikipedia/source credit |
| Places API | Filter by state/category/search | Adds `city` filter, `GET /places/nearby?lat&lng`, `GET /places/:id/nearby` |
| Trip destination chips | Hardcoded list incl. cities not in the catalog (Pelling, Kodaikanal, Sundarbans…) | Catalog cities from the new `GET /cities?state=`, busiest first; the old list is only an offline fallback |
| Popular foods | Every dish showed a made-up "★ 4.8" | Removed (there is no rating data) |
| Place hub story | No sign when the narration was not grounded | Shows the same AI-imagined notice and sources as the story screen |

## Part II: AI specs 01–04 (review §5–§8)

| Review item | Status |
|---|---|
| 01: retrieve → inject → generate → validate; flag non-catalog stops (§5.2) | Done (`stops[].from_catalog`, `meta.grounding`) |
| 01: "majority" has no number; log a match metric (§5.4) | **Added** a fixed target: `meta.grounding.target_ratio` (0.6) and `meets_target`, also in the planner log line. `eval:grounding` runs the acceptance check against demo cities |
| 01: retrieval by "city/region, category, rating/importance" (§5.2) | **Fixed.** Retrieval ranked by `rating`, which ingested places don't have, so it was effectively alphabetical. Places are now ranked per city by importance and cities are interleaved, so a state scope gets every city's landmarks. Old names resolve ("Mysore" → Mysuru, "Bombay" → Mumbai, "Banaras" → Varanasi) |
| 02: grounded story, `sources[]`, clear fallback when the catalog is empty (§6) | Done |
| 02: historical evidence thresholds (§10) | **Added.** A story counts as grounded only with ≥ `STORY_MIN_EVIDENCE` (2) retrieved rows; below that the notice says how many entries exist |
| 03: real weather signals, mappable catalog alternatives, labelled fallbacks, no silent rewrite (§7) | Done |
| 03: thresholds/radius unspecified → configurable + documented (§7.4, §10) | **Added** env vars (below); the response includes the active `thresholds` |
| 03: (new) open-air sites never offered as shelter | Added: ghats, lakes, gardens and *bagh*s are filtered out of rain alternatives now that ghats are ingested |
| 04: patch → validate → apply → persist; preserve metadata; owner-only (§8.1–8.2) | Done |
| 04: acceptance criteria missing in the source (§8.3) | **Added** the tests the review recommends: valid patch applies and persists, schema rejection, invalid patch, unaffected days + metadata preserved, persistence after reload (second edit builds on the first), impossible request refused, budget cap, concurrent write, access control (`src/services/tripEditor.test.ts`) |
| Full vector RAG (§9, §12) | Not added, per spec. SQL retrieval passes the eval set |

## Proposed thresholds

The source uses "majority", "a high share", "hundreds", "dozens". These defaults turn those words into pass/fail lines. They are proposals: agree on them before treating them as a contract.

| Threshold | Default | Env var |
|---|---|---|
| Planner: share of named stops from the catalog | 0.6 | `TRIP_PLANNER_MATCH_TARGET` |
| Planner: catalog places injected into the prompt | 24 | `TRIP_PLANNER_CATALOG_LIMIT` |
| Story: retrieved rows needed to count as grounded | 2 | `STORY_MIN_EVIDENCE` |
| Weather: rain probability that makes a day stressed | 50% | `WEATHER_REROUTE_RAIN_PCT` |
| Weather: daytime high that makes a day stressed | 40 °C | `WEATHER_REROUTE_HEAT_C` |
| Weather: search radius, then widened once | 15 km → 30 km | `WEATHER_REROUTE_RADIUS_KM`, `WEATHER_REROUTE_WIDE_RADIUS_KM` |
| Catalog: places with coordinates + brief | ≥ 300 | `CATALOG_MIN_PLACES` |
| Catalog: foods / festivals / history entries | ≥ 24 each | `CATALOG_MIN_FOODS`, `CATALOG_MIN_FESTIVALS`, `CATALOG_MIN_HISTORY` |
| Catalog: places with an image / a Wikipedia link | ≥ 80% / ≥ 80% | `CATALOG_MIN_IMAGE_SHARE`, `CATALOG_MIN_WIKI_SHARE` |

## Still open

- **Thresholds** above need sign-off (review §10, §13).
- **Anonymous trips** (`user_id` null) can be read and edited by anyone holding the trip id, same as `GET /ai/trip/:id` already allowed. If edits should require login, `canAccessTrip` in `src/services/tripStore.ts` is the one place to change (review §10, "authentication described conditionally").
- **Specs 05–15** are not implemented. The review says they are roadmap entries without schemas, APIs or acceptance criteria and need full specs first.
- **Data gaps** the report shows: Shillong and Tawang have 1 place each, Bodh Gaya and Madikeri 2. Only 10 of 50 foods have recipe steps, and 8 of 40 history entries are linked to a place.
- **Image licences:** Commons images get a credit line pointing to the file page. Per-file licence names are not stored.

## Rollout

On the deployed database:

```bash
cd apps/backend
npm run db:push                       # adds places.importance (or apply drizzle/0003_place_importance.sql)
npm run ingest:check-classes          # optional: class ids still match Wikidata
npm run ingest -- --jobs places       # backfills importance, adds missed landmarks, fixes city assignment
npm run catalog:report
npm run eval:retrieval
npm run eval:grounding                # optional, uses Groq quota
```

Already-enriched places don't call Wikipedia again; only new places do. While the Wikidata query service limits clients to 1 request per minute (it did during an outage on 2026-10-13), the places job takes about one minute per city, so ~65 minutes for 63 cities. The client waits and retries on 429 automatically.
