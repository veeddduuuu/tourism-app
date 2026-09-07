# Aaroh — Content DB & AI/RAG Feature Specs

Product specification pack for Aaroh (India cultural tourism app).

**Contents:** Content database ingest spec + AI/RAG feature specs

---

\newpage

# Aaroh Content Database — Spec

**Out of scope:** RAG, embeddings, vector DBs, scraping social sites, paid Places APIs as the primary source.

---

## Problem

The current DB seed is a small hand-written demo (roughly a dozen states, ~25 cities, ~40 places, a handful of foods/festivals/history rows). Most places lack coordinates. That is enough for UI scaffolding, not for maps, discovery, or grounded trip planning.

Aaroh needs a real content catalog: enough places, foods, festivals, and history that list/map/detail screens and the trip planner can rely on **our data** instead of inventing it.

---

## Goal

Ship an **idempotent ingest layer** that fills NeonDB from free, documented sources plus small curated JSON packs, so re-runs update rather than duplicate.

Rough v1 bar (guidance, not a hard contract):

| Domain | Directionally “good enough” |
|--------|-----------------------------|
| States / cities | Curated tourist-city allowlist with lat/lng (expand beyond the demo set) |
| Places | On the order of **500+** with lat/lng and a real short brief |
| Foods + recipes | Dozens of dishes; many with ingredients/steps; sensible state linkage where known |
| Festivals | Dozens covering national + major regional |
| History | Mix of national timeline + entries linked to important places |

Quality beats raw volume. Empty OSM nodes and junk POIs are worse than fewer solid rows.

---

## Current system (context)

- Monorepo; content lives in `apps/backend` (Drizzle + Neon/Postgres).
- Schema already has: `states`, `cities`, `places`, `history_entries`, `traditional_foods`, `recipes`, `festivals`, `hotels`, `ai_trips`.
- `places` already supports name, category, lat/lng, rating, entry fee, timings, `history_brief`, images, `wikipedia_url`, plus FTS on name/brief.
- Existing `seed.ts` is a wipe-and-insert demo fixture — fine for local smoke tests, **not** the production content path.
- Product plan already assumes free sources: Wikidata, Wikipedia, TheMealDB / Open Food Facts, later Overpass / OpenTripMap for POI densification. Prefer those over inventing new paid pipelines.

Trip planner today is multi-agent LLM + live tools (weather, news). It does **not** yet systematically pull from the places catalog. Once the catalog is real, retrieving nearby/top places for a destination and injecting them into itinerary generation is desirable — still ordinary SQL/API retrieval, not RAG.

---

## Requirements

### Content model

Keep using the existing tables. Extend them only where ingest safety or provenance needs it, for example:

- Stable external id on places (e.g. Wikidata id) and a unique constraint so upserts work.
- `source` (and optionally `updated_at`) on ingested rows.
- Cities/places should not ship without coordinates when they are meant to appear on a map.
- Categories should stay a small controlled set (heritage, temple, nature, beach, hill, museum, fort, other — adjust if the app already uses a fixed set).

Dedupe strategy is part of the design: prefer external id; fall back to something like `(city_id, name)` where needed.

### Ingest vs demo seed

- **Demo seed:** small, local, optional wipe — developer convenience.
- **Ingest:** separate scripts/modules, upsert-oriented, safe to re-run against a populated DB.
- Support a dry-run mode and clear logging (counts inserted/updated/skipped).

### Sources (expected)

| Content | Primary approach |
|---------|------------------|
| Cities | Curated allowlist (JSON or similar) with state, coords; don’t auto-ingest every town in India |
| Places | Wikidata discovery scoped per city / region, then Wikipedia summary for `history_brief`, link, and thumbnail where available |
| Extra POI density (optional later) | OpenTripMap and/or Overpass — only keep rows that still get useful text/coords |
| Food | TheMealDB (Indian) for recipe bodies; curated pack for iconic state dishes and correct state tagging (wrong state is worse than null) |
| Festivals | Curated pack — public APIs are weak here |
| History | Small curated national timeline + place-linked entries for major sites (curated preferred for accuracy) |

Respect rate limits and API etiquette (especially Wikipedia). Cache or backoff as needed during bulk enrich.

### Product behavior once data exists

- Places APIs: filter/search by state, city, category; detail includes brief, images, wiki link when present.
- Map/nearby needs real lat/lng.
- Food/festival/history screens read from DB, not hardcoded frontend lists.
- Trip planner should be able to use destination-relevant places from the DB (names + briefs) when generating itineraries.

### Non-goals

- Vector search / RAG / LangChain / Pinecone.
- Scraping Reddit, Quora, TripAdvisor, etc.
- Google Places (or similar) as the main corpus.
- One giant unfiltered India OSM dump.
- Wiping production tables on every ingest run.

---

## Design expectations (leave room to invent)

Folder layout, script entrypoints, and exact SPARQL/filters are left open. The following are expectations, not a mandated file tree:

- Curated packs live as versioned data files in the backend (cities, foods, festivals, history).
- Ingest code is modular (clients for Wikidata/Wikipedia/MealDB, shared upsert helpers, rate limiting).
- npm/package scripts make common ingest jobs easy to run.
- City-scoped place discovery with a **per-city cap** and type allowlisting beats a single global “LIMIT 500” dump.
- Prefer places that have an English Wikipedia sitelink (better briefs, fewer orphans).
- Images: Wikimedia/Wikipedia thumbnails are fine for v1; don’t reuse one Unsplash URL for everything.
- Idempotency and provenance are mandatory; clever architecture beyond that is optional.

Optional later: admin/CMS for human edits; periodic refresh of Wikipedia briefs; Cloudinary mirroring for images.

---

## Acceptance criteria

Treat these as the bar for “done” for this spec:

1. Re-running ingest does not create duplicate places for the same external id.
2. Catalog size and quality are clearly past the demo seed (hundreds of places with coords + non-empty briefs; foods/festivals/history no longer token samples).
3. A high share of places have a usable image URL and Wikipedia (or equivalent) reference when available.
4. Allowlisted cities used for ingest all have coordinates and valid state FKs.
5. Map/list/detail flows work against ingested data without relying on hardcoded place arrays.
6. README or short ops note documents how to run ingest (env vars, order of jobs if any, dry-run).
7. Demo `seed.ts` remains usable for empty-local bootstraps without being the only content strategy.

---

## Risks (known)

- Wikidata returns noisy POIs → cap per city, filter by type, prefer Wikipedia-linked entities.
- Wrong city attachment → use distance/bbox around the city center; drop outliers.
- Wikipedia throttling → sequential/slow enrich, backoff, optional on-disk cache during a run.
- TheMealDB coverage of Indian regional food is thin → curated JSON is source of truth for identity/state.
- Hotlinked images break → prefer stable Wiki thumbnails; mirror later if needed.

---

## Reference

Broader product/implementation context: `docs/AAROH_Implementation_Plan_Phase1-3.md` (stack choices, example Wikidata/MealDB sketches, milestone “500+ places”). This spec overrides the hand-seed mindset; examples in that plan are starting points, not copy-paste mandates.


\newpage

# Aaroh AI & RAG Feature Specs

Product specifications for AI-facing capabilities on Aaroh (India cultural tourism app). Each sheet is a **spec** — problem, rationale, approach, and acceptance bar — not an implementation tutorial.

Related: content catalog work is specified in `../CONTENT_DB_INGEST_SPEC.md`. Several features assume places/foods/history eventually have real briefs; a small curated city pack can unblock AI work beforehand.

---

## Spec sheet structure

| Section | Purpose |
|---------|---------|
| **Problem statement** | What is broken or missing for the user / product today |
| **Why** | Why this feature matters for Aaroh |
| **How** | Intended approach at product + system level — not a mandated file tree |
| **Goal** | What “done” roughly looks like |
| **Context** | Hooks into current product surfaces |
| **Requirements / Non-goals** | Scope fences |
| **Acceptance criteria** | Definition of done for review |

---

## Spec index

### Deepen what exists

| # | Spec | Focus |
|---|------|--------|
| 01 | Grounded trip planner | Retrieve catalog places into itinerary agents |
| 02 | Catalog-grounded state stories | Narrations from DB history, not pure LLM memory |
| 03 | Weather reroute brain | Bad-weather day → real indoor/nearby alternatives |
| 04 | Conversational trip editor | Chat patches on a saved itinerary |

### On-roadmap / Part 2 style

| # | Spec | Focus |
|---|------|--------|
| 05 | Sthanik Gyaan — Ask a Local | Classic city-tip RAG |
| 06 | Tirtha Yatra pilgrimage mode | Faith-travel planner + rules knowledge |
| 07 | Potli AI packing | Itinerary + weather + cultural rules → pack list |
| 08 | Safarnama journey story | Shareable trip narrative from plan + place briefs |

### Newer rich bets

| # | Spec | Focus |
|---|------|--------|
| 09 | On-site place companion | “Explain this place” + short FAQ |
| 10 | Itinerary contradiction critic | Fact/distance/safety issue finder |
| 11 | Multilingual cultural Q&A | Ask in Indian languages; answer grounded + translated |
| 12 | Trust / tourist-trap ranking | Signals that change recommendation weight |
| 13 | Festival & event overlay | Align trip days with festivals on dates |
| 14 | Photo → place → context | Vision ID + retrieved place context |
| 15 | Offline city brain pack | Downloadable per-city knowledge for weak networks |


\newpage

# Spec 01 — Grounded Trip Planner

**Depends on:** Places (and ideally foods/festivals) with names, coords, briefs — full ingest or a curated city pack.

---

## Problem statement

The trip planner already produces structured itineraries via Groq agents, but day plans can invent landmarks, ignore what Aaroh actually stores, and feel generic. Users cannot tell which stops are “in the app” versus model memory. That weakens trust and wastes the content DB once it grows.

---

## Why

Aaroh’s edge is cultural depth and a owned catalog, not another freeform LLM itinerary. Grounding the planner in retrieved places makes plans **checkable, mappable, and consistent** with Discover/map screens. It is the highest-leverage AI improvement for the current product and a natural first step before full vector RAG.

---

## How

Before or during itinerary (and related) agent runs, **retrieve** a shortlist of destination-relevant places from Postgres (by city/region, category, rating/importance). Inject compact rows (id, name, category, brief, lat/lng) into the agent context and instruct the model to **prefer** those ids/names. Persist references to catalog ids on itinerary items when possible. SQL retrieve-then-prompt is enough for v1; semantic search is optional later.

Live tools (weather, safety news) stay as they are — this sheet is about **catalog grounding**, not replacing tools.

---

## Goal

Itineraries for supported cities mostly use real Aaroh places; UI can deep-link or show “from catalog” on stops; hallucination of famous-but-wrong-local sites drops for those cities.

---

## Context

- Backend: `apps/backend` trip planner agents (`itinerary`, hotels, etc.), `POST /ai/trip/plan`, `ai_trips` persistence.
- Data: `places` (+ cities/states); foods/festivals optional extras in context.
- Frontend: itinerary display in the Expo app.

---

## Requirements

- Retrieval scoped to the trip destination (and nearby cities if multi-city).
- Context budgets stay bounded (top N places, truncated briefs).
- Model instructions: prefer retrieved places; if improvising, mark as non-catalog.
- Structured itinerary output remains valid against existing schemas.
- Simple metric or log: fraction of named stops matching catalog names/ids.

## Non-goals

- Full pgvector RAG pipeline (unless you already need it for another sheet).
- Replacing budget/weather/safety agent logic.
- Scraping the web at plan time for place text.

---

## Acceptance criteria

1. For at least one demo city pack, a generated plan’s majority of activity stops resolve to catalog places.
2. Re-run planner still returns schema-valid JSON.
3. Docs/notes explain the retrieve → inject → generate flow and any flags for non-catalog stops.
4. No regression: weather/safety tools still participate when configured.


\newpage

# Spec 02 — Catalog-Grounded State Stories

**Depends on:** State-linked places and/or `history_entries` with usable text (ingest or curated pack).

---

## Problem statement

State stories today are generated from a system prompt plus the state name. The model invents vivid scenes that may be wrong, uncited, and disconnected from places the user can open in-app. As a cultural product, inaccurate “history audio” is a trust risk.

---

## Why

Stories are a signature emotional feature. Grounding them turns the content DB into **experience**, not just list UI, and gives a clean RAG-or-retrieve demo: same endpoint, better truthfulness, optional citations to places/eras.

---

## How

On story request for a state: retrieve a handful of place briefs and history entries for that state; build a grounded context block; ask the LLM for the existing JSON shape (`title`, `monument`, `narration`) while requiring the monument and facts to come from retrieved material. Optionally return `sources[]` (place ids / titles). Cache results (Redis or DB) by state + content version if useful.

---

## Goal

Story output for covered states is narratively strong **and** traceable to catalog snippets; monument field matches a real place when one exists.

---

## Context

- `generateStory` in backend Groq service; `GET`-style story route under AI routes.
- Tables: `places.history_brief`, `history_entries`, `states`.

---

## Requirements

- Empty catalog → clear fallback or error, not silent hallucination presented as fact.
- Keep response format compatible with current frontend audio/story UX unless you version the API.
- Prefer second-person immersive tone already used in the product.

## Non-goals

- Full audiobook generation or multi-chapter sagas.
- User-uploaded story corpora.
- Multilingual narration (see multilingual Q&A sheet if combining later).

---

## Acceptance criteria

1. For demo states with seeded history/places, narration clearly reflects retrieved facts.
2. Monument corresponds to a catalog place when available.
3. Optional sources list present or documented as follow-up.
4. Rate limiting / caching behavior remains sane under the existing AI limiter.


\newpage

# Spec 03 — Weather Reroute Brain

**Depends on:** Trip itinerary structure, Open-Meteo (or existing weather tool), places with categories + coords.

---

## Problem statement

Bad weather ruins outdoor-heavy days. Users get a forecast or alert but not **actionable swaps** tied to where they already are in the plan. Generic “visit a museum” advice is useless without real nearby indoor options Aaroh knows about.

---

## Why

Weather-aware rerouting is a planned product differentiator and a concrete AI+tools story: live forecast + catalog retrieval + LLM ranking. It makes the planner feel alive after generation, not one-shot.

---

## How

Given a trip id (or day payload) and a weather-stressed date: detect outdoor-leaning activities; retrieve candidate places near that day’s city/coords filtered toward indoor/covered/flexible categories (museum, fort interiors, temple, food experiences, etc.); LLM returns ranked alternatives with short reasons and optional “replace activity X.” Expose as an API the frontend can call from weather UI or itinerary day cards.

---

## Goal

For a demo trip in a known city, a rainy/high-precip day yields 3 concrete, mappable alternatives from the catalog (or clearly labeled fallbacks).

---

## Context

- Weather tool / Open-Meteo already in planner ecosystem.
- Places categories and lat/lng; itinerary days with themes/activities.
- Implementation plan mentions weather alternatives as an AI route.

---

## Requirements

- Use real weather signals (precip, alerts), not vibes-only prompts.
- Alternatives should include place id/name when from catalog.
- Keep suggestions geographically plausible (same city / short radius).
- Graceful behavior if few indoor places exist in DB.

## Non-goals

- Automatic silent rewrite of the whole trip without user confirm.
- Airline/train rebooking.
- Training a custom weather model.

---

## Acceptance criteria

1. API accepts trip/day context and returns structured alternatives.
2. At least one demo path shows catalog-backed indoor options under bad forecast.
3. Reasons reference weather + place type.
4. Documented how categories/radius were chosen.


\newpage

# Spec 04 — Conversational Trip Editor

**Depends on:** Persisted `ai_trips` (or equivalent) with structured itinerary JSON.

---

## Problem statement

Regenerating a full multi-agent plan for every tweak (“make day 2 lighter”, “more temples”, “cheaper food”) is slow, costly, and loses user agency. Users need to **steer** an existing plan in natural language and see a patch, not a brand-new unrelated trip.

---

## Why

Chat-over-itinerary is how people already think (“can we skip the fort?”). It showcases agent memory/state, lowers Groq usage vs full regen, and unlocks retention after the first plan. Works well without requiring vectors on day one.

---

## How

Load saved trip JSON into context (plus optional retrieved places matching edit intent). User sends an instruction; model returns a **structured patch** (replace day, reorder, swap activities, adjust budget notes) validated against schema; apply patch server-side; return updated itinerary. Support a short chat history per trip. Refuse or clarify unsafe/impossible edits (e.g. negative days).

---

## Goal

A user can perform common edits via chat and get a valid updated itinerary without running the full planner pipeline every time.

---

## Context

- `POST /ai/trip/plan`, trip get-by-id, `ai_trips.generated_itinerary`.
- Frontend itinerary screens; add a chat entry point.

---

## Requirements

- Patch validation (Zod/schema) before persist.
- Preserve trip metadata (dates, budget envelope) unless the user explicitly changes them.
- Log/model note when falling back to partial full-regen for hard edits.
- Auth: only owner can edit their trip if auth is enforced.

## Non-goals

- General travel chatbot unrelated to the saved trip.
- Multi-user collaborative editing.
- Voice UI (can compose later with existing voice/translate stack).

---

## Acceptance criteria

1. At least five edit intents work on a demo trip (pace, interest mix, cut cost, swap day theme, remove stop).
2. Invalid model output does not corrupt stored JSON.
3. UI shows before/after or clear updated day cards.
4. Short write-up of patch schema and failure modes.


\newpage

# Spec 05 — Sthanik Gyaan (Ask a Local)

**Depends on:** Curated tip documents per city; optional later community submissions. Content ingest helps but tips are a **separate corpus**.

---

## Problem statement

Generic travel LLMs and TripAdvisor-style lists push the same tourist-trap answers. Locals know cheaper, better, weirder places — but that knowledge is scattered and not in Aaroh’s product loop. Users asking “where do locals eat chaat in Lucknow?” get unreliable freeform answers.

---

## Why

This is the clearest **RAG** story in the roadmap: retrieve verified local tips, then generate. It differentiates Aaroh as cultural/local, creates a community flywheel later, and is the natural home for pgvector if the team wants vector search experience.

---

## How

Build a tip corpus (JSON/Markdown chunks: city, topic tags, text, source, trust). Ingest into Postgres (FTS and/or `pgvector`). On question: embed or keyword-retrieve top chunks for that city → LLM answers **only** from chunks, with citations. Empty retrieval → refuse or ask clarifying question. Optional: flag tourist-trap tips via trust sheet (#12).

Start with 2–3 cities and ~50–100 tips each; quality over national scale.

---

## Goal

In demo cities, local questions return cited answers grounded in the tip corpus, not generic web lore.

---

## Context

- Part 2 product narrative: “Sthanik Gyaan / Ask a Local.”
- Stack freedom: LangChain optional; raw retrieve + Groq is fine.
- Frontend: simple ask box on city or Discover.

---

## Requirements

- Every answer lists supporting tip ids/snippets.
- City scoping is mandatory (no cross-city contamination without intent).
- Moderation path documented for future user-submitted tips (even if v1 is curated-only).
- Eval set: 10–20 questions with expected tip references.

## Non-goals

- Live scraping of Reddit/Quora as production corpus.
- Fine-tuning a full local LLM.
- Replacing the main trip planner.

---

## Acceptance criteria

1. End-to-end ask → retrieve → answer → citations for ≥2 cities.
2. Held-out questions show grounding (manual or scripted check).
3. Clear docs for adding tips and re-indexing.
4. Rate limits on the ask endpoint.


\newpage

# Spec 06 — Tirtha Yatra (Pilgrimage Mode)

**Depends on:** Temple/place data; curated temple rules & calendar constraints; optional panchang/auspicious-date API.

---

## Problem statement

Standard trip planners optimize for sightseeing pace and Instagram stops. Pilgrimage travel (Char Dham, temple circuits, Gurpurab travel, etc.) needs **ritual calendars, dress codes, queue realities, and resting patterns** that generic itineraries ignore — a large underserved India segment.

---

## Why

Tirtha Yatra positions Aaroh on a culturally specific wedge competitors skip. It is AI + structured knowledge (rules DB) more than open-web chat, and pairs well with festivals/places already in the schema.

---

## How

Add a planning mode/flag: inputs include circuit or destination, dates, mobility, sect/tradition notes if offered. Retrieve relevant temples/places + **rules documents** (dress, photography, prasadam, closure days). Optionally call a panchang/auspicious API. LLM produces a pilgrimage-aware itinerary (darshan windows, rest days, packing/cultural notes) with citations to rules entries. Keep output schema close to normal trips for UI reuse where possible.

---

## Goal

A demo circuit (e.g. a small South India temple loop or Golden Temple–centered trip) yields a plan that respects documented rules and date constraints better than the default planner.

---

## Context

- Part 2: Tirtha Yatra AI; Drik Panchang mentioned as optional.
- Reuse trip planner agents with different system prompts + retrieval packs.

---

## Requirements

- Rules corpus is curated and citable (no invented temple law).
- Sensitive handling: no sectarian judgment; factual logistics only.
- Explicit limitations when rules data is missing.

## Non-goals

- Religious authority or personalized spiritual advice.
- Payment/donation integrations.
- Crowdsourced theology debates.

---

## Acceptance criteria

1. Mode selectable in API and/or UI.
2. At least one circuit demo with rules citations in output.
3. Dress/closure constraints appear when present in corpus.
4. Short ethics/limitations note in README for the feature.


\newpage

# Spec 07 — Potli AI (Smart Packing)

**Depends on:** Saved or draft itinerary; weather forecast; small cultural-rules pack.

---

## Problem statement

Generic packing lists (“bring a jacket”) ignore Indian trip realities: temple dress codes, monsoon days on specific dates, hill vs plains legs, festival colors, barefoot zones. Users either overpack or get turned away at entrances.

---

## Why

High user delight, fast to ship, and a crisp AI story: structured inputs → practical checklist. Complements planner and weather without needing a huge RAG corpus. Easy demo for stakeholders.

---

## How

Input: trip id or itinerary JSON + dates. Pull daily weather summaries; retrieve cultural rules matching stop categories/cities (head covering, modest dress, rain gear for Western Ghats monsoon, etc.). LLM returns day-aware packing list grouped by essentials / clothing / documents / cultural must-haves, with reasons tied to days or places. Persist optional packing result on the trip.

---

## Goal

Given a demo itinerary, user gets a specific, justified packing list — not a generic worldwide template.

---

## Context

- Part 2: Potli AI.
- Open-Meteo / weather agent outputs; places categories; trip JSON.

---

## Requirements

- Reasons must reference itinerary days and/or weather/rules.
- Rules file is data, not hard-coded in prompts only.
- Support family vs solo traveler count if present on trip.

## Non-goals

- E-commerce checkout for packing items.
- Airline baggage fee optimization.
- Medical advice beyond trivial altitude/rain notes (and those should be sourced).

---

## Acceptance criteria

1. API + simple UI section on itinerary.
2. Demo shows temple dress + rain items when relevant.
3. Rules pack documented and editable.
4. Output structured (JSON) for rendering checklists.


\newpage

# Spec 08 — Safarnama (Journey Story Generator)

**Depends on:** Itinerary JSON; place briefs; optional photos later (vision can wait).

---

## Problem statement

Users finish trips with camera rolls but no story. Writing a travelogue is effort; generic LLM “trip blogs” lack the places Aaroh already knows. Sharing is a growth loop Aaroh is not capturing.

---

## Why

Safarnama turns planner output into **social artifact** — retention and acquisition. Grounding in place briefs keeps the story on-brand and factual enough for a cultural app. Stretch path to multimodal photo captions.

---

## How

v1: from trip itinerary + retrieved briefs for visited/planned stops, generate a titled narrative (short magazine-style sections per day), highlight food/heritage moments, optional pull-quotes. Export as Markdown/JSON for in-app reader or share card. v2 (optional): accept photo list + captions via vision model.

---

## Goal

One-tap story from a demo trip that names real stops and reads like a travel essay, not a bullet itinerary dump.

---

## Context

- Part 2: Safarnama.
- `ai_trips`, places briefs; frontend share sheet nice-to-have.

---

## Requirements

- Prefer catalog place names; don’t invent side trips not in the plan.
- Length controls (short / standard).
- Language: English v1; hook to translation later if desired.

## Non-goals

- Full PDF print pipeline (unless trivial).
- Auto-posting to Instagram/Twitter.
- Replacing the factual itinerary view.

---

## Acceptance criteria

1. Endpoint returns structured story sections from a trip id.
2. Spot-check: stops mentioned ⊆ itinerary stops.
3. Basic in-app or web preview.
4. Note on how photos would plug in later (even if unimplemented).


\newpage

# Spec 09 — On-Site Place Companion

**Depends on:** Place detail records with briefs/history; optional audio TTS already in app stack  
**Out of scope:** Full offline museum headset product; AR overlays (separate roadmap)

---

## Problem statement

Standing at a monument, users open a thin detail card or a wall of Wikipedia. They want a short, spoken-friendly “what am I looking at?”, plus a few grounded FAQs, without leaving the cultural moment for a search engine.

---

## Why

Converts the content DB into a **live guide**. High emotional impact, clear retrieve-then-generate pattern, and pairs with translation/voice later. Strong “why Aaroh on-site” story.

---

## How

1. Context: `place_id` (from detail screen) or resolved place from search.
2. Retrieve brief, history entries, timings/fee if present.
3. Generate: (a) ~60–90s narration script, (b) 3–5 FAQ Q&As strictly from retrieved text.
4. Optional: device TTS / existing speech pipeline.
5. Cite source fields; if unknown (“exact construction cost”), say unknown.

---

## Goal

From any rich place page, one tap yields narration + FAQ that don’t invent major facts beyond the catalog.

---

## Context

- Place detail routes/UI in the Expo app  
- History entries linked to places  
- Overlaps Spec 02 techniques but scoped to one place, not a whole state

---

## Requirements

- Works with `place_id` as primary key.
- FAQ answers include “based on Aaroh brief / history entry” style grounding.
- Latency suitable for on-site use; cache per place where sensible.
- Language: English v1; hook for Spec 11 later.

## Non-goals

- Real-time crowd agent.
- Indoor navigation blue-dot.
- Replacing professional licensed guides’ livelihoods with false authority claims — tone should stay assistive.

---

## Acceptance criteria

1. For 5 seeded places, narration references entities present in briefs.
2. FAQ refuses or hedges when not in corpus.
3. UI entry point from place detail.
4. Documented prompt + retrieval query.


\newpage

# Spec 10 — Itinerary Contradiction Critic

**Depends on:** Generated itinerary; catalog places with coords; weather/safety outputs when available  
**Out of scope:** Guaranteeing perfect real-world logistics; live traffic ETA as v1 requirement

---

## Problem statement

Multi-agent planners can emit plans that look coherent but hide contradictions: too many distant sights in one morning, outdoor treks on red-alert rain days, ignored safety notes, or stops not open in spirit (festival closures) without any warning to the user.

---

## Why

Trust is the scarce resource in AI travel. A **critic layer** that outputs structured issues is good engineering (eval harness), good UX (warnings), and good science (measurable precision/recall on synthetic bad plans). Complements Spec 01 rather than replacing it.

---

## How

1. Input: full trip memory / itinerary JSON (+ weather, safety, retrieved place coords).
2. Deterministic checks where possible (haversine distance vs pace, duplicate stops, empty days).
3. LLM critic for softer issues (theme mismatch, cultural sensitivity hints) constrained by retrieved facts.
4. Output: `issues[]` with severity, day index, message, optional `related_place_ids`.
5. Optionally feed issues back for one revision pass (careful with cost/loops).

---

## Goal

An API (or planner stage) that flags real problems on imperfect plans with structured, testable output — usable as a badge/warning list in UI.

---

## Context

- Existing `critic` agent in `tripPlanner` can be extended or replaced thoughtfully  
- Spec 01’s place ids make distance checks meaningful  
- Safety/weather agents already populate memory

---

## Requirements

- Machine-readable issue schema.
- Mix of rule-based and LLM checks; don’t LLM things arithmetic can do.
- Golden set of ≥10 synthetic “broken” itineraries for regression.
- Critic must not invent POIs; only comment on the plan + retrieved context.

## Non-goals

- Auto-fixing every issue without user consent.
- Legal liability disclaimers as the only output.
- Becoming a general fact-checker for all of India.

---

## Acceptance criteria

1. Golden set: majority of planted issues detected; false-positive rate discussed honestly.
2. UI or JSON consumer can list warnings by day.
3. Runs within acceptable extra latency (document p50/p95 on sample).
4. Clear separation: deterministic vs model judgments.


\newpage

# Spec 11 — Multilingual Cultural Q&A

**Depends on:** Retrievable English (or bilingual) corpus — place briefs, tips (Spec 05), rules packs; Bhashini/Groq translation  
**Out of scope:** Perfect literary translation; speech UI as hard requirement (nice stretch)

---

## Problem statement

Many travelers and domestic tourists think in Hindi or regional languages, but Aaroh’s knowledge is largely English. Translating the UI is not enough if **answers** to cultural questions aren’t available in the user’s language or aren’t grounded.

---

## Why

India-first product credibility. Combines retrieval + translation (already on the roadmap) into one feature. Distinct from Spec 05 by centering **language**, not only hyperlocal tips.

---

## How

1. Detect or accept `question` + `language` (+ optional `city` / `place_id`).
2. Retrieve relevant chunks in the corpus language (typically English).
3. Generate answer grounded in chunks (cite ids).
4. Translate answer (and optionally citations’ titles) via Bhashini or Groq translation service already in backend.
5. Return bilingual payload if useful (`answer_native`, `answer_en`, `citations`).

Retrieval first, then translate — don’t translate the whole DB up front for v1.

---

## Goal

Ask a cultural/travel question in at least 2 Indian languages for a pilot city/place and get a grounded answer in that language.

---

## Context

- Existing translation services / Bhashini path in backend  
- Voice pipeline in product plan can wrap this later  
- Corpus may be place briefs and/or Sthanik tips

---

## Requirements

- Supported language list explicit (start small: Hindi + English, then one South Indian language if translation quality allows).
- Grounding + citation rules same as other RAG sheets.
- Clear failure when retrieval empty (translated “I don’t know”).

## Non-goals

- Offline on-device LLM for all 22 scheduled languages on day one.
- Translating the entire catalog into 22 languages as a blocker.

---

## Acceptance criteria

1. Test set of questions in Hindi (and one more if claimed) with citation-backed answers.
2. Untranslatable / failed MT path handled.
3. English baseline still works.
4. Latency and MT provider documented.


\newpage

# Spec 12 — Trust & Tourist-Trap Ranking

**Depends on:** Places and/or tips collections; optional user auth for flags  
**Out of scope:** Defamation warfare; paid “boost listing” marketplace as v1

---

## Problem statement

Not all sources are equal. Community tips and LLM suggestions can push tourist traps. Without trust signals, Spec 01/05 retrieval treats every row the same — and bad tips poison the product.

---

## Why

Makes RAG/retrieval **honest**. Supports the Part 2 “anti-tourist-trap” idea and creates a ranking/ML-lite project (weights, moderation) alongside generative AI. Improves planner and Ask a Local quality without new prose generation.

---

## How

1. Define signals: source tier (manual curated > wiki-linked place > community), user trap flags, report counts, recency, moderator state.
2. Store on places/tips: `trust_score` or equivalent components.
3. Retrieval sorts/filters by trust; planner down-ranks low trust.
4. Optional: LLM classifies incoming community tips as spam/scam-report/tip (moderation assist only).
5. User affordance: “Mark as tourist trap” / “Useful tip” with rate limits.

---

## Goal

Pilot city where retrieval and recommendations visibly prefer high-trust rows and expose a simple flagging loop.

---

## Context

- Spec 05 community flywheel  
- Spec 01 ranking of candidate places  
- Auth via existing Clerk (or project auth) if flags are per-user

---

## Requirements

- Transparent-ish scoring (document formula).
- Abuse resistance: rate limits, auth for votes.
- No hard deletion of places on a single flag — weight decay.
- Admin or script path to reset/curate scores.

## Non-goals

- Full review platform like Google Reviews.
- Selling rank to businesses in v1.

---

## Acceptance criteria

1. Formula documented; sample data shows reordering before/after flags.
2. Flag API + basic persistence works.
3. Planner or Ask a Local uses scores in ranking.
4. Spam classification (if any) evaluated on a tiny labeled set.


\newpage

# Spec 13 — Festival & Event Overlay

**Depends on:** `festivals` table (or pack) with months/dates; trip date range; city/state linkage  
**Out of scope:** Full ticketed events marketplace; live concert scrapers

---

## Problem statement

Trips are planned on calendar dates, but itineraries often ignore that the user will be in Kolkata during Durga Puja or Jaipur near a major mela. Users miss once-a-year cultural peaks — or get surprised by closures and crowds.

---

## Why

Festivals are core Aaroh DNA (calendar feature already envisioned). Overlaying them onto AI plans is a concrete retrieve-then-reason feature with seasonal delight and practical warnings.

---

## How

1. Given trip `start_date` / `end_date` and destinations, retrieve overlapping festivals (month/date rules; lunar approx OK if documented).
2. Inject into planner or a post-pass: suggest day shifts, festival-specific activities, crowd/closure cautions.
3. UI: chips on days (“Onam week”) linking to festival detail.
4. LLM phrases suggestions; festival facts come from DB rows only.

---

## Goal

Plans (or a post-process panel) that mention real overlapping festivals with ids and optional schedule tweaks.

---

## Context

- `festivals` schema and discover/calendar UI  
- Trip planner date fields already on `TripParams`  
- Content ingest/curated festival pack quality matters

---

## Requirements

- Overlap logic testable without LLM.
- Festival suggestions carry `festival_id`.
- Distinguish “celebrate this” vs “expect crowds/closures”.
- Handle national vs state-scoped festivals.

## Non-goals

- Exact tithi-perfect astronomy for every festival in v1 (approximate + disclaimer OK).
- Booking puja tickets.

---

## Acceptance criteria

1. Fixed trip dates in a festival-heavy region surface the right festival row(s).
2. Itinerary or overlay UI shows them.
3. No festival invented off-DB.
4. Unit tests for date overlap helper.


\newpage

# Spec 14 — Photo → Place → Context

**Depends on:** Vision-capable API (or caption model); place catalog for retrieval; camera permissions  
**Out of scope:** Perfect recognition of obscure unmarked ruins; AR reconstruction (Kaal Darshan-style) as v1

---

## Problem statement

Users shoot a temple or fort façade and still don’t know what it is — or they know the name but want instant grounded context. Typing search mid-street is clumsy; pure vision models hallucinate monument names.

---

## Why

Viral, highly demoable, India-visual-rich. Combines **vision** with **retrieval** (match to catalog / wiki title → brief). Multimodal work that still ends in Aaroh place pages.

---

## How

1. Client uploads image (compressed) or sends to backend.
2. Vision step: propose candidate landmark labels / descriptions (and confidence).
3. Match candidates against `places` (name FTS, geo if GPS available, aliases).
4. On match: return place card + short companion blurb (Spec 09 style) from DB.
5. On low confidence: ask user to confirm top-2 candidates or fall back to text search — **don’t** assert a wrong famous name.

---

## Goal

In pilot cities with distinctive monuments, a photo often resolves to the correct `place_id` with grounded text; failures stay honest.

---

## Context

- Place images and names in DB  
- Optional GPS from phone to constrain search  
- Part 2 mentions vision for Safarnama; this is the sharper recognition product

---

## Requirements

- Privacy: images retention policy documented (process & delete vs short cache).
- Confidence thresholds and user confirmation UX.
- Works on mid-range Android under reasonable lighting for famous sites.
- Rate limit uploads.

## Non-goals

- Training a custom India landmark CNN as a blocker (API vision OK for v1).
- Identifying individual people.
- Full offline vision pack in v1 (see Spec 15 for offline text packs).

---

## Acceptance criteria

1. Labeled test set of ≥15 photos across ≥5 monuments; report top-1 accuracy after retrieval match.
2. Wrong high-confidence assertions minimized (prefer abstain).
3. Successful match opens/returns Aaroh place context.
4. Privacy note in README.


\newpage

# Spec 15 — Offline City Brain Pack

**Depends on:** Per-city export of places briefs, tips, key phrases, festival snippets  
**Out of scope:** Full offline LLM weights on device as a must; entire India offline in v1

---

## Problem statement

India travel often hits weak connectivity exactly where guidance is needed (hills, old cities, rural approaches). Online-only AI and APIs fail; users need a **downloadable city pack** that still answers basic questions or powers a tiny local retrieve-then-generate / template flow.

---

## Why

Matches Aaroh’s offline content ambition and is a systems-y AI project (packaging, versioning, sync, size budgets). Differentiates from cloud-only travel GPT wrappers. Complements Spec 05/09 when the network drops.

---

## How

1. Define pack format (JSON/SQLite): places, briefs, tips chunks, metadata, version, city id.
2. Server job: build pack from DB for allowlisted cities; measure MB size.
3. App: download / update / delete packs; show storage use.
4. Offline UX v1: local search + scripted or small-model answers from retrieved chunks; if no on-device LLM, show retrieved snippets + canned “guide cards” without pretending live chat.
5. Stretch: tiny on-device model or edge cache — optional, not required for acceptance.

---

## Goal

At least one city pack downloadable and usable offline for browse + grounded Q&A-or-cards without network.

---

## Context

- Market docs mention offline state/content packs  
- Expo app storage / file system APIs  
- Content ingest quality caps pack usefulness

---

## Requirements

- Pack versioning and update check.
- Size budget target documented (e.g. aim under a stated MB for pilot city).
- Clear UI when offline vs online AI.
- License/source attribution preserved in pack.

## Non-goals

- Shipping a 7B model inside the APK as v1.
- Offline maps tileset as part of this spec (can link to existing map offline work if any).

---

## Acceptance criteria

1. Airplane-mode demo: place list/briefs for pilot city work from pack.
2. Offline “answer” or card flow uses only pack text (no silent cloud fallback).
3. Pack build script reproducible from DB.
4. Size + version documented.
