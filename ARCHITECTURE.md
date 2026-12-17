# Aaroh — Architecture & Technical Audit

> Repository audited: `/home/vedant/Projects/tourism-qa` (worktree of `tourism-app`, monorepo package `aaroh`)
> Audit status: Baseline audit completed without modifying application source code (`Q01`).
> Note on workspace environment: `node_modules` is not installed in the fresh `tourism-qa` worktree; findings below are derived from direct static inspection of the codebase, schema, migrations, configs, and scripts.

---

## 1. Technology Stack

| Layer | Technology / Libraries | Notes |
|---|---|---|
| Monorepo & Build | Turborepo (`turbo`), npm workspaces (`apps/*`, `packages/*`), TypeScript `^5.0`–`5.9` | Root scripts: `dev`, `build`, `lint`, `test`, `typecheck`, `demo:*`, `test:browser` |
| Runtime | Node.js 22 (pinned `22.23.4` in `render.yaml`), `npm@10.5.0` | Backend uses `ts-node-dev` (dev) / `tsc` -> `dist/index.js` (prod) |
| Backend API | Express `4.19`, Zod `3.22`, Helmet `7.1`, CORS, Morgan, `express-rate-limit` `8.5` | Common error envelope `{ error, code, detail?, requestId }` + `X-Request-Id` |
| Database & ORM | PostgreSQL (Neon serverless `@neondatabase/serverless` `1.1`), Drizzle ORM `0.45`, `drizzle-kit` `0.31` | 15 tables, 5 migrations (`0000`–`0004`), GIN full-text search on `places` & `traditional_foods` |
| Cache | Redis (`ioredis` `5.4`), optional lazy connection | Best-effort `cacheGet`/`cacheSet` (`REDIS_URL`); gracefully degrades to no-op |
| Auth & Identity | Clerk (`@clerk/expo` `^4.3` on frontend; RS256 JWT + JWKS/PEM verification via `jsonwebtoken` on backend) | `users.clerk_user_id` maps Clerk `sub` to Aaroh UUID; supports guest browsing |
| AI / LLM | Groq SDK (`groq-sdk` `0.9`, default `openai/gpt-oss-20b`) | Multi-agent trip planner, trip brief parser, trip chat editor, weather reroute ranker, grounded stories, Sthanik Gyaan, Potli AI, legacy `/api/translate` |
| External APIs & Data | Open-Meteo (weather + geocoding), OpenStreetMap Nominatim (listings), OpenFreeMap vector tiles (`@mapbox/vector-tile` + `pbf` for nearby services), NewsAPI (safety headlines), Bhashini ULCA/Dhruva (23 candidate Indian/EN languages + ASR), Pollinations.ai (try-on concept image URL), Wikidata/Wikipedia/TheMealDB (catalog ingest CLI) | Several integrations depend on optional env keys (`BHASHINI_*`, `NEWS_API_KEY`, `GROQ_API_KEY`, `CLERK_*`) |
| Frontend App | React Native `0.81.5`, React `19.1.0`, Expo SDK `~54.0`, Expo Router `~6.0` (file-based routing, mobile + single-origin web export) | Fonts: `Playfair Display`, `Plus Jakarta Sans`, `Noto Serif Devanagari`, `Noto Sans`; Icons: `lucide-react-native`; Maps: `maplibre-gl` (web) / `@rnmapbox/maps` + SVG India map |
| Testing & Acceptance | Node built-in `node:test` (`ts-node/register/transpile-only`), Playwright acceptance scripts (`scripts/*.mjs`), eval CLIs (`apps/backend/src/eval/`) | Backend: 19 `.test.ts` files; Frontend: 10 `.test.ts` files |
| Deployment | Render Blueprint (`render.yaml`, single Free Node web service serving Expo web dist via `WEB_DIST_DIR`), Docker Compose (`frontend`, `backend`, `redis`) | `TRUST_RENDER_CLIENT_IP=true` reads `CF-Connecting-IP` |

---

## 2. Architecture Overview

### 2.1 High-Level Topology

```text
Expo App (iOS / Android / Web)
   │  services/http.ts (Bearer Clerk JWT, AbortController, ApiError)
   ▼
Express API (/api/*, /health, /health/ready)  [+ optional static SPA at / via WEB_DIST_DIR]
   ├── Middleware: requestContext (X-Request-Id + telemetry + error envelope)
   │               helmet, cors, morgan (masks ?lat=&lng=), rateLimit, auth (requireAuth / optionalAuth)
   ├── Routes: 20 routers under /api/*
   ├── Multi-Agent Trip Planner (tripPlanner/):
   │     [Weather ∥ Travel ∥ Safety ∥ Hotels ∥ Catalog Grounding]
   │        -> ItineraryAgent (groundItinerary)
   │        -> BudgetAgent (reconcileBudget + up to 2 revise passes; hard cap)
   │        -> CriticAgent (deterministic checkItinerary)
   ├── Services: Groq stories/chat/Potli, Bhashini MT/ASR, OSM Nominatim, OpenFreeMap PBF tiles,
   │             Open-Meteo forecast, Ask Bharat reviewed pilot, Cultural Passport rules
   └── Persistence:
         ├── PostgreSQL (Neon / Drizzle) — 15 tables (catalog + user-owned data)
         └── Redis (optional) — story cache, Bhashini config/text cache, OSM listing cache
```

### 2.2 Key Architectural Patterns
- **Single-Origin Production Web Serving**: `apps/backend/src/index.ts` serves `apps/frontend/dist` when `WEB_DIST_DIR` is configured, falling back to `index.html` for client routes while bypassing `/api`, `/health`, `/assets`, and `/_expo`.
- **Client-Side Local Persistence vs Server Account Data**:
  - **Server-owned (Clerk-authenticated)**: `ai_trips` (saved trips, packing lists, edit chat history), `saved_phrases`, `festival_reminders`, `passport_visits`, `user_badges`.
  - **Device/Browser-local**: active draft/plan (`aaroh.active-trip.v1`), Safarnama journal (`aaroh.journal.v1`), manual passport stamps (`aaroh.manual_passport.v1` via `deviceStorage`), wishlist (`aaroh.wishlist.v1`), offline region packs (`aaroh.offline-packs.v1`), budget ledger (`aaroh.expenses` via `localStorage`), route order (`aaroh.route`), Suvidha accessibility toggles (`aaroh.suvidha.v1`), analytics opt-in (`aaroh.analytics_consent.v1`), trip companion visited-stop state. Note: several local features (`offline`, `budget`, `route-order`, `suvidha`, `tripReview`) currently persist only via `window.localStorage` on web and are session-only or disabled on native.
- **Store Architecture (Frontend)**: Custom dependency-free stores built on React 19 `useSyncExternalStore` (`appStore.ts`, `avatarStore.ts`, `suvidhaStore.ts`, `wishlistStore.ts`) — Zustand is not installed.
- **Grounding & Honest Limits**: Trip planner (`grounding.ts`), stories (`storyGrounding.ts`), weather reroute (`weatherReroute.ts`), and Ask Bharat (`askBharat.ts`) explicitly distinguish catalog-backed facts from ungrounded/unavailable data rather than fabricating metadata.

---

## 3. Directory Structure

```text
tourism-qa/
├── apps/
│   ├── backend/
│   │   ├── content/                 # Curated JSON packs (states, cities, foods, festivals, history) + eval cases
│   │   ├── drizzle/                 # SQL migrations 0000..0004 + snapshots
│   │   └── src/
│   │       ├── config.ts            # IPv4-first DNS/net fix + root .env loader
│   │       ├── index.ts             # Express app entrypoint
│   │       ├── content/             # Ask Bharat reviewed Jaipur/Rajasthan passages & SHA-256 hashes
│   │       ├── db/                  # Drizzle client, schema.ts, Redis client, wipe-and-seed demo script
│   │       ├── eval/                # Retrieval, grounding, and Ask Bharat CLI evaluators
│   │       ├── ingest/              # Idempotent catalog ingest CLI (Wikidata, Wikipedia, MealDB, JSON packs)
│   │       ├── middleware/          # auth, errorHandler, rateLimit, requestContext
│   │       ├── routes/              # 20 Express routers mounted via routes/index.ts
│   │       ├── scripts/             # Legacy migration & SQL table ensure helpers
│   │       ├── services/            # Business logic + external adapters + unit tests
│   │       ├── tripPlanner/         # Orchestrator, 7 agents, tools (Open-Meteo, NewsAPI), budgetMath, grounding
│   │       └── utils/               # envNumber, groqParams, parseQuery
│   └── frontend/
│       ├── animations/              # Empty placeholder files (Fade.ts, Scale.ts, Slide.ts)
│       ├── app/                     # Expo Router screens (_layout, (auth)/*, (tabs)/*, stack routes)
│       ├── assets/                  # Audio (maharashtra.mp3), guides, curated images, map geojson, 23 mascot assets, videos
│       ├── components/              # UI components grouped by domain (common, home, trip, guide, translate, passport, listings, map, videos, previews, festivals, auth, cards, animations, ui)
│       ├── constants/               # Theme tokens, editorialStyles, curatedMedia, showcase, tripCities, indiaMap, quickPhrases, mascotArt, guides
│       ├── food/ & place/           # Orphaned empty [id].tsx files outside app/
│       ├── hooks/                   # useApiQuery, useAvatar, usePackingList, useTripVisits, unused template hooks
│       ├── lib/                     # Pure domain logic & storage adapters (journal, expenses, routeOrder, offlinePacks, tripReview, tripCompanion, telemetry, clerk, googleAuth)
│       ├── locales/                 # Empty placeholder files `en` and `hi` (0 bytes)
│       ├── providers/               # AuthProvider, ClerkTree, authContext, TripTrackingProvider
│       ├── scripts/                 # map generator, reset-project, legacy test_phase3..7 scripts
│       ├── services/                # http.ts, contracts.ts, endpoints/*.ts
│       ├── stores/                  # appStore, avatarStore, suvidhaStore, wishlistStore
│       ├── types/                   # Legacy types/festivals stub + empty food/history/place files
│       └── utils/                   # recipeScale.ts (+ test) + empty distance/formatDate/helpers files
├── packages/
│   └── shared/                      # @aaroh/shared contracts & pure logic (askBharat, dayRoute, tripCompanion, tripReview, packingList)
├── docs/
│   ├── ai-feature-specs/            # Specs 01–16 + README
│   └── *.docx                       # Project plan & market/feature docs
├── scripts/                         # Acceptance & smoke verification scripts (*.mjs) + fixtures
├── .env.example, docker-compose.yml, render.yaml, turbo.json, eslint.config.js, ui-revamp.md
```

---

## 4. Existing Features Matrix

| Feature | Current Status | Notes / Evidence |
|---|---|---|
| Public Catalog (States, Cities, Places, Foods/Recipes, Festivals, History, Search) | Implemented | Full DB + Express routes + Expo screens (`states`, `state`, `destination/[id]`, `food`, `food/[id]`, `festivals`, `festival/[id]`, `history`, `history/[id]`, `search`, `map`) |
| Clerk Authentication & Guest Mode | Implemented | Email/password + MFA email code + Google SSO + backend-assisted `/api/auth/register` + `optionalAuth`/`requireAuth`; gracefully disables when Clerk keys absent |
| Multi-Agent AI Trip Planner & Saved Trips | Implemented | `POST /api/ai/trip/plan`, `POST /api/ai/trip/brief` (Plan with Aarohi), `GET /api/ai/trip/history`, `GET /api/ai/trip/:id`, `POST /api/trips` |
| Conversational Trip Editor, Stop Locking & Route Ordering | Implemented | `GET/POST /api/ai/trip/:id/edit`, `edit-decision` (apply/reject/undo), `edit-lock`, `day-route`; guest browser-local fallback via `tripReview.ts`; standalone `/route-order` tool |
| Weather Forecasts & Rain Reroute | Implemented | `GET /api/weather` (Open-Meteo 7-day, 5-min in-memory cache) + `POST /api/ai/trip/weather-alternatives` (`/weather`, `/rain-plan`) |
| Catalog-Grounded State/Place Stories | Implemented | `GET /api/ai/story` (`/story`) + embedded in `/api/ai/place-hub`; TTS via device `expo-speech`; hosted `audioUrl` always `null` |
| Sthanik Gyaan (Local Place Chat) | Backend implemented; UI buried | `POST /api/ai/place-chat` works inside `/place-hub` ("Ask local" tab), but has no top-level entry point and `showcase.ts` still marks it `Coming Soon` |
| Potli AI Packing List | Implemented (auth-gated) | `GET/POST/PATCH /api/trips/:id/packing-list` + `/packing-list/[tripId].tsx`; button only appears on `/itinerary` when `saved_trip_id` exists; `showcase.ts` marks `Integration Pending` |
| Translation & Saved Phrases | Dual implementation; key-gated | `/api/translation/*` uses Bhashini (23 candidate codes, capabilities check, ASR, saved phrases DB); duplicate `/api/translate` uses Groq LLM (unused by frontend) |
| Cultural Passport & GPS Check-In | Implemented (provisional Gate 3) | Server GPS verification (`300m`, `100m` accuracy, `24h` dedup), 5 badges, weekly IST challenge + client-local `ManualPassport` |
| Festival Reminders | Storage only | Full CRUD `/api/reminders` + `/reminders`; `delivery: "not_configured"` (no push/email sender) |
| Nearby Hotels & Restaurants (`/listings`) | Implemented (OSM adapter) | Uses OpenStreetMap Nominatim (`osmProvider`); no live prices/ratings/availability; gated behind `LISTINGS_PROVIDER` |
| Trip Companion & Emergency Nearby Services | Implemented | Live location tracking + arrival memory prompt + `/api/trip-companion/nearby` (OpenFreeMap PBF tiles for hospitals/banks/ATMs/fuel) |
| Safarnama Travel Journal | Client-local preview | `TravelJournal.tsx` + `MemoryComposer.tsx` under `/feature/safarnama` & Passport Memories tab; localStorage/AsyncStorage + HTML print/PDF export; no backend sync/AI story generation |
| Suvidha Senior/Accessibility Mode | Client-local preview | `suvidhaStore.ts` + `Suvidha.tsx` under `/feature/suvidha`; enlarges `JourneyScreen` text, reduces motion in `PressableScale`/`Welcome`, defaults relaxed pace; web-only persistence |
| Offline Regional Packs | Web preview | `GET /api/catalog/pack?state=` + `/offline`; `localStorage` max 5 packs on web only (not persisted on native) |
| Ask Bharat Pilot | Deterministic pilot | `POST /api/ask-bharat` (`/ask-bharat`); closed English regex matcher over 4 SHA-256-verified Jaipur/Rajasthan Teej & Kalbelia passages |
| Curated Videos & Cinema Gallery | Partial | `/api/videos` serves `curated_videos` (`moderation_state='approved'`); `/cinema` is a static Ken Burns photo slideshow (`CURATED_MEDIA`) |
| Traditional Attire Virtual Try-On | Concept / Mock illustration | Backend `/api/ai/try-on` builds Pollinations.ai fictional person URL (12 outfits); `/feature/wardrobe` & `/feature/try-on` show SVG `GarmentIllustration`; no camera/AR |
| Kaal Darshan / Monument Time | Concept overlap | `showcase.ts` defines `kaal` pointing to `/monument-time` (Taj Mahal circa-1900 vs 2016 slider + history events); scheduled for frontend removal (`F12`) & backend check (`B12`) |
| Privacy & Telemetry | Implemented (in-memory) | `GET /api/telemetry/ready`, `GET /api/telemetry/summary`, `POST /api/telemetry/events` (consent-gated); `/diagnostics`; PII/coordinates stripped |
| Suraksha Shield, Dharohar Sevak, Karigar Connect, Tirtha Yatra | Roadmap stubs only | Descriptions in `showcase.ts` only; zero backend routes, services, or DB tables |

---

## 5. API Contracts

**Base URL**: `http://localhost:3000` (API mounted at `/api`, health at `/health`, `/health/ready`).
**Error Envelope (all `>=400` JSON responses via `requestContext`)**: `{ error: string, code: string, detail?: unknown, details?: ZodIssue[], requestId: string }` + `X-Request-Id` header.
**Rate Limits (`express-rate-limit`)**: Global `/api` `100/15m`; AI planner/brief/story `10/hr`; Place Hub `30/hr`; Place Chat `40/15m`; Trip Assist (`edit`, `edit-decision`, `weather-alternatives`) `30/15m`; Try-On `20/hr`; Translation `60/15m`; Auth register `10/15m`; Passport check-in `30/15m`.

| Method & Path | Auth | Request / Query | Response Shape |
|---|---|---|---|
| `GET /health` | Public | — | `{ status: 'ok', ts }` |
| `GET /health/ready` | Public | — | `{ status: 'ok' \| 'degraded', ts, uptimeS, dependencies: { database, redis } }` |
| `GET /api/auth/session` | Optional | — | `{ authenticated, userId, clerkUserId }` |
| `GET /api/auth/me` | Required | — | `{ user: { id, clerkUserId, email, name } }` |
| `POST /api/auth/register` | Public | `{ email, password (min 8) }` | `201 { created: true }` or `200 { created: false, existing: true }` |
| `GET /api/catalog/stats` | Public | — | `{ counts: { states, places, foods, recipes, festivals, history }, measuredAt, note, targets }` |
| `GET /api/catalog/states` | Public | — | `{ data: StateRow[] }` (includes `placeCount`) |
| `GET /api/catalog/pack` | Public | `?state=` | `{ version: 1, downloadedAt, region, truncated, places, foods, festivals, history, note }` |
| `GET /api/cities` | Public | `?state=` | `{ data: CatalogCity[] }` |
| `GET /api/places` | Public | `?ids=&state=&city=&category=&search=&page=&limit=` | `{ data: PlaceRow[], total, page, limit }` |
| `GET /api/places/nearby` | Public | `?lat=&lng=&radius_km=&limit=&category=&exclude=` | `{ data: NearbyPlaceRow[], center, radius_km }` |
| `GET /api/places/:id` | Public | `:id` UUID | `PlaceRow & { attribution }` |
| `GET /api/places/:id/nearby` | Public | `:id` UUID, `?radius_km=&limit=&category=` | `{ data: NearbyPlaceRow[], center, radius_km }` |
| `GET /api/foods` | Public | `?state=&category=&search=&page=&limit=` | `{ data: FoodRow[], total, page, limit }` |
| `GET /api/foods/:id` | Public | `:id` UUID | `FoodRow & { recipe: RecipeRow \| null }` |
| `GET /api/festivals` | Public | `?month=&state=&isNational=&search=&page=&limit=` | `{ data: FestivalRow[], total, page, limit }` |
| `GET /api/festivals/:id` | Public | `:id` UUID | `FestivalRow` |
| `GET /api/history` | Public | `?era=&period=&placeId=&page=&limit=` | `{ data: HistoryRow[], total, page, limit }` |
| `GET /api/history/:id` | Public | `:id` UUID | `HistoryRow` |
| `GET /api/search` | Public | `?q= (min 2)&types=&limit=` | `{ query, results: { places, foods, festivals } }` |
| `GET /api/weather` | Public | `?lat (6..38)&lng (68..98)` | `{ source, fetchedAt, cached, days[] }` |
| `POST /api/ask-bharat` | Public | `{ question, city, place?, language? }` (`.strict()`) | `AskBharatAnswer` (`answered \| unknown \| conflict \| unsupported_language`) |
| `POST /api/ai/trip/brief` | Public | `{ message, current }` | `{ draft, question }` |
| `POST /api/ai/trip/plan` | Optional | `tripPlanRequestSchema` | `TripPlan & { saved_trip_id: string \| null }` |
| `GET /api/ai/trip/history` | Required | `?page=&limit=` | `{ data: AiTripRow[], total, page, limit }` |
| `GET /api/ai/trip/:id` | Required | `:id` UUID (owner-only) | `AiTripRow` |
| `POST /api/ai/trip/weather-alternatives` | Optional* | `{ trip_id?, date?, day_index?, destination?, day?, assume_bad_weather? }` (*401 if `trip_id` used anonymously) | `RerouteResult` |
| `GET /api/ai/trip/:id/chat` | Required | `:id` UUID (owner-only) | `{ trip_id, messages, plan, proposal }` |
| `POST /api/ai/trip/:id/edit` | Required | `{ message }` | `TripEditResult` (`proposed \| clarify \| refuse`) |
| `POST /api/ai/trip/:id/edit-decision` | Required | `{ action: 'apply'\|'reject'\|'undo', proposal_id? }` | `{ plan }` |
| `POST /api/ai/trip/:id/day-route` | Required | `{ index, date, expected, stops: [{ key, locked }] }` | `{ plan }` |
| `POST /api/ai/trip/:id/edit-lock` | Required | `{ day, name, locked }` | `{ plan }` |
| `GET /api/ai/story` | Public | `?state=&city=&place=` | `{ state, title, monument, narration, sources, grounded, notice, audioUrl: null, cached }` |
| `GET /api/ai/place-hub` | Public | `?city=&place=&destination=&date=` | `PlaceHubPayload` |
| `POST /api/ai/place-chat` | Public | `{ city, place?, destination?, date?, messages[] }` | `{ reply }` |
| `GET /api/ai/try-on/outfits` | Public | `?city=&destination=` | `{ outfits: ClothingOutfit[] }` |
| `POST /api/ai/try-on` | Public | `{ city, destination?, outfitId, gender }` | `{ outfit, gender, city, imageUrl, mode, disclosure }` |
| `POST /api/translate` | Public | `{ text, source, target }` (Groq legacy) | `{ translation, source, target, cached }` |
| `GET /api/translation/languages` | Public | — | `{ data: { code, name }[], total, coverage, note }` |
| `GET /api/translation/capabilities` | Public | `?source=&target=` | `{ provider, configured, supported, status, detail }` |
| `POST /api/translation/translate` | Optional | `{ text, source, target }` (Bhashini) | `{ data: TranslationResult }` |
| `POST /api/translation/transcribe` | Optional | `{ audioContent, source, audioFormat?, samplingRate? }` | `{ data: TranscriptionResult }` |
| `POST /api/translation/speech-to-translation` | Optional | `{ audioContent, source, target, audioFormat?, samplingRate? }` | `{ data: { transcript, translation } }` |
| `GET /api/translation/phrases` | Required | `?page=&limit=` | `{ data: SavedPhrase[], total, page, limit }` |
| `POST /api/translation/phrases` | Required | `{ sourceLang, targetLang, sourceText, translatedText, transliteration? }` | `201 { data: SavedPhrase }` |
| `DELETE /api/translation/phrases/:id` | Required | `:id` UUID (owner-only) | `204` |
| `POST /api/trips` | Required | `{ budget?, duration?, preferences?, itinerary }` | `201 { data: AiTripRow }` |
| `GET /api/trips/:id` | Required | `:id` row UUID or `trip_id` | `{ data: AiTripRow }` |
| `GET /api/trips/:id/packing-list` | Required | `:id` | `{ data: PackingList }` (`404` if not yet generated) |
| `POST /api/trips/:id/packing-list` | Required | `:id` | `{ data: PackingList }` (idempotent / optimistic lock) |
| `PATCH /api/trips/:id/packing-list` | Required | `{ action: 'check'\|'add'\|'remove', ... }` | `{ data: PackingList }` |
| `POST /api/trip-companion/nearby` | Public | `{ lat, lng, category: 'hospital'\|'bank'\|'atm'\|'fuel' }` | `{ items, radiusKm: 5, source: 'openstreetmap' }` |
| `GET /api/passport` | Required | — | `Passport` (`placesVisited, verifiedVisits, badges, challenge, policy`) |
| `GET /api/passport/visits` | Required | `?page=&limit=` | `{ data: PassportVisit[], total, page, limit }` |
| `POST /api/passport/visits` | Required | `{ placeId, lat, lng, accuracyM }` | `{ visit, duplicate, newlyAwarded, passport }` |
| `GET /api/reminders` | Required | — | `{ data: FestivalReminder[], total, delivery: 'not_configured' }` |
| `POST /api/reminders` | Required | `{ festivalId, remindAt, timezone?, note? }` | `201 { data, delivery }` (upserts per user+festival) |
| `PATCH /api/reminders/:id` | Required | `{ remindAt?, timezone?, note?, cancelled? }` | `{ data, delivery }` |
| `DELETE /api/reminders/:id` | Required | `:id` UUID (owner-only) | `204` |
| `GET /api/videos` | Public | `?placeId=&stateId=&state=&page=&limit=` | `{ data: PlaceVideo[], total, page, limit }` (`approved` only) |
| `GET /api/videos/:id` | Public | `:id` UUID | `PlaceVideo` |
| `GET /api/listings/:kind` | Public | `:kind` in `hotels \| restaurants`, `?city=&lat=&lng=&radiusKm=&openNow=&minRating=&maxPriceLevel=&page=&limit=` | `ListingsResponse` |
| `GET /api/telemetry/ready` | Public | — | `ReadinessSnapshot` |
| `GET /api/telemetry/summary` | Public | — | Non-PII route latency/status/event counters |
| `POST /api/telemetry/events` | Public | `{ consented: true, events[] }` | `202 { accepted, externalProvider: 'not_configured' }` |

---

## 6. Database Schema & Migrations

Defined in `apps/backend/src/db/schema.ts` with Drizzle SQL migrations `0000`–`0004`:

| Table | Key Columns & Types | Relationships & Indexes |
|---|---|---|
| `states` | `id` (uuid PK), `name`, `capital`, `region`, `language`, `description`, `image_url`, `best_season`, `source`, timestamps | Unique `states_name_uidx` |
| `cities` | `id`, `state_id` FK->`states`, `name`, `lat`, `lng` (`numeric(9,6)`), `description`, `external_id`, `source`, `updated_at` | Unique `cities_external_id_uidx`, `cities_state_name_uidx` |
| `places` | `id`, `city_id` FK->`cities`, `name`, `category`, `lat`, `lng`, `rating`, `entry_fee`, `timings`, `history_brief`, `images` (jsonb), `wikipedia_url`, `importance`, `external_id`, `source`, `updated_at` | GIN FTS `places_fts`, unique `places_external_id_uidx`, `places_city_name_uidx` |
| `history_entries` | `id`, `place_id` FK->`places`, `era`, `year`, `event_title`, `description`, `media_url`, `external_id`, `source`, `updated_at` | Unique `history_external_id_uidx` |
| `traditional_foods` | `id`, `state_id` FK->`states`, `name`, `category`, `prep_time`, `difficulty`, `description`, `image_url`, `external_id`, `source`, `updated_at` | GIN FTS `foods_fts`, unique `foods_external_id_uidx` |
| `recipes` | `id`, `food_id` FK->`traditional_foods`, `ingredients` (jsonb), `steps` (jsonb), `nutritional_info` (jsonb), `video_url`, `source`, `updated_at` | Unique `recipes_food_id_uidx` |
| `festivals` | `id`, `state_id` FK->`states`, `name`, `month`, `duration_days`, `description`, `traditions`, `is_national`, `external_id`, `source`, `updated_at` | Unique `festivals_external_id_uidx` |
| `hotels` | `id`, `city_id` FK->`cities`, `name`, `stars`, `price_per_night`, `amenities` (jsonb), `lat`, `lng`, `booking_url`, `rating`, `source` | Catalog table (unused by live `/listings` OSM adapter) |
| `users` | `id`, `clerk_user_id` (unique), `email` (unique, nullable), `password_hash` (legacy nullable), `name`, timestamps | Mapped on auth via `ensureUserForClerk` |
| `ai_trips` | `id`, `user_id` FK->`users` (cascade), `budget`, `duration`, `preferences` (jsonb), `generated_itinerary` (jsonb), `packing_list` (jsonb), `packing_list_hash`, `packing_list_generated_at`, `chat_history` (jsonb), `created_at` | Stores trip plans, Potli checklists, edit proposals/undo, chat |
| `saved_phrases` | `id`, `user_id` FK->`users` (cascade), `source_lang`, `target_lang`, `source_text`, `translated_text`, `transliteration`, `created_at` | Index `saved_phrases_user_created_idx` |
| `festival_reminders` | `id`, `user_id` FK->`users` (cascade), `festival_id` FK->`festivals` (cascade), `remind_at`, `timezone`, `delivery_state`, `note`, timestamps | Unique `festival_reminders_user_festival_uidx` |
| `curated_videos` | `id`, `place_id` FK->`places` (set null), `state_id` FK->`states` (set null), `title`, `description`, `media_url`, `thumbnail_url`, `captions_url`, `duration_s`, `language`, `credit`, `license`, `moderation_state`, `sort_order`, `external_id`, timestamps | Indexes on `place_id`, `state_id`; unique `external_id` |
| `passport_visits` | `id`, `user_id` FK->`users` (cascade), `place_id` FK->`places` (cascade), `method`, `status`, `reject_reason`, `distance_m`, `accuracy_m`, `rule_version`, `visited_at` | Indexes `passport_visits_user_place_idx`, `passport_visits_user_visited_idx`; **no raw GPS coordinates persisted** |
| `user_badges` | `id`, `user_id` FK->`users` (cascade), `badge_id`, `rule_version`, `awarded_at` | Unique `user_badges_user_badge_uidx` |

---

## 7. Shared Components & Cross-Workspace Contracts

- **`packages/shared` (`@aaroh/shared`)**:
  - `src/index.ts` — `HealthResponse`, `TripParams`, `TripPlan`, `TripItinerary`, `TripPlanResponse`
  - `src/askBharat.ts` — `AskBharatRequest`, `AskBharatAnswer`
  - `src/dayRoute.ts` — `DayStop`, `dayStops()`, `stopKey()`, `routeVersion()`, `reviseDay()`
  - `src/tripCompanion.ts` — `NEARBY_CATEGORIES`, `NEARBY_RADIUS_KM`, `Coordinates`, `NearbyService`, `NearbyServices`, `validCoordinates()`, `distanceKm()`
  - `src/tripReview.ts` — `ReviewDay`, `PlanCheck`, `checkItinerary()`
  - `src/trip/packingList.ts` — `PackingCategory`, `PackingItem`, `PackingList`
  - **Note**: `apps/frontend/package.json` omits `@aaroh/shared` in `dependencies` (relies on workspace hoisting), whereas `apps/backend/package.json` lists `"@aaroh/shared": "*"`.
- **Frontend Shared Infrastructure (`apps/frontend`)**:
  - **HTTP & Contracts**: `services/http.ts`, `services/contracts.ts`, `services/endpoints/*.ts` (note: `contracts.ts` duplicates several shapes from `packages/shared`, creating drift risk)
  - **Providers & Stores**: `AuthProvider.tsx` (+ `ClerkTree.tsx`, `authContext.ts`), `TripTrackingProvider.tsx`, `appStore.ts`, `avatarStore.ts`, `suvidhaStore.ts`, `wishlistStore.ts`
  - **Active Common UI Components**: `JourneyScreen.tsx` (`Action`, `QueryFeedback`, `useJourneyStyles`), `EditorialControls.tsx` (`Pressable`, `TextInput`, `focusStyle`), `PressableScale.tsx`, `PlaceCarousel.tsx`, `DeckSlideshow.tsx`, `SavePlaceButton.tsx`, `TripMap.tsx`, `TripCalendar.tsx`, `DayTimeline.tsx`, `DayRouteEditor.tsx`, `PlanningDesk.tsx`, `MascotAvatar.tsx`, `SpeechBubble.tsx`, `GuideCompanion.tsx`, `AvatarLoadingScreen.tsx`, `AnimatedTabBar.tsx`, `ExploreEditorial.tsx`, `IndiaMap.tsx`
  - **Unused / Redundant Frontend Components (detailed in Q02)**: `components/home/{AppHeader,FeaturedDestinations,FeaturedGrid,FestivalSection,HeroCarousel,HistorySection,PopularFoods,StatsGrid}`, `components/common/{Button,GlassCard,SectionHeader}`, `components/guide/{AvatarGuideOverlay,GuideAvatar}`, `components/passport/CheckInButton`, `components/potli/potliButton`, `components/story/StoryCard`, `components/map/{FloatingClouds,FlyingBirds,StateCard,StateShape}`, `components/ui/{collapsible,icon-symbol*}`, `components/animations/*`, `animations/*`.

---

## 8. Functional Gaps Mapped to `TASKS.md`

### Frontend (`F01`–`F14`)
- **`F01` Discover India UI/UX revamp**: Home (`(tabs)/index.tsx`) and `TripPreferences` use warm parchment (`EDITORIAL`) while `Explore`, `Food`, `Festivals`, `History`, `PlaceHub`, `Itinerary`, `Profile`, `Listings` remain dark navy (`COLORS.background`), leaving the `ui-revamp.md` Almanac migration incomplete.
- **`F02` Ask Bharat placement & accessibility**: Currently only a tile inside `Explore` (`(tabs)/explore.tsx`); not surfaced in trip/place/home flows; restricted to English Jaipur/Rajasthan pilot.
- **`F03` Sthanik Gyan contextual visibility**: Hidden as the `"Ask local"` tab inside `/place-hub` and still listed as `Coming Soon` in `constants/showcase.ts`.
- **`F04` Potli AI feature visibility**: Button in `itinerary.tsx` only appears when `plan.saved_trip_id` exists (invisible for unsaved/guest trips); `components/potli/potliButton.tsx` is unused; `showcase.ts` marks it `Integration Pending`.
- **`F05` Nearby Stays and Food visibility**: `/listings` is only linked from `Explore` and `destination/[id].tsx`, not contextually surfaced from `itinerary.tsx` days or `trip-companion.tsx`.
- **`F06` Cultural Passport UI refinement**: `CheckInButton.tsx` (server GPS check-in component) is **not imported anywhere** (`destination/[id].tsx` only renders `ManualCheckIn` from `ManualPassport.tsx`!), so verified GPS check-ins (`POST /api/passport/visits`) are unreachable from UI!
- **`F07` Translation interface integration**: Currently isolated to hidden tab `(tabs)/translate` (linked from `Profile` and `itinerary` tools); no inline translation in PlaceHub, Ask Bharat, or stories; `appStore.language` is unused.
- **`F08` Festivals & Cultural Calendar interface**: Month-based list in `(tabs)/festivals` works, but no reminder creation UI check/visibility integration or delivery disclaimer alignment if reminders stay non-push, plus `types/festival.ts` has legacy mock data.
- **`F09` Senior Citizen Accessibility (Suvidha)**: Only available under `/feature/suvidha`; `useJourneyStyles` only enlarges text on `JourneyScreen` consumers (ignored by Home, Explore, Itinerary, TripPreferences, Food, Festivals, History, Translate, Profile); `suvidhaStore.ts` uses `localStorage` only (no native persistence).
- **`F10` Traditional Attire Virtual Try-On interface**: Split between `/place-hub` ("Try on" tab hitting Pollinations URL) and `/feature/wardrobe` & `/feature/try-on` (static SVG `GarmentIllustration`); no unified UX or real try-on flow.
- **`F11` A Journey Through Time placement**: `(tabs)/history` and `/monument-time` exist; `/monument-time` is linked from `showcase.ts` under `kaal` and `monument-ar` rather than cleanly integrated into History / Discover flows.
- **`F12` Kaal Darshan frontend removal**: `kaal` entry remains in `apps/frontend/constants/showcase.ts` (line 28) pointing to `/monument-time`.
- **`F13` Global design consistency**: Mixed light parchment (`#FFF3DC`/`#FAF5E9`) vs dark navy (`#101936`) themes, mixed typography (`PlayfairDisplay`/`PlusJakartaSans` hardcoded in `trip-preferences.tsx` vs `NotoSerifDevanagari`/`NotoSans` in `typography.ts`), and native storage gaps (`localStorage` in `suvidhaStore`, `offline`, `budget`, `route-order`).
- **`F14` Responsive design & mobile usability**: Several screens (`Explore` 2-col 48.5% tiles, `PlaceHub`, `TripCompanion`, `Itinerary`) need full responsive 320–1440px and native-mobile verification.

### Backend (`B01`–`B13`)
- **`B01` APIs & functional gaps**: Redundant `/api/translate` (Groq) vs `/api/translation/*` (Bhashini); `CriticAgent` bypasses LLM and runs deterministic checks only; `hotels` DB table unused by `/api/listings`; `curated_videos` may lack seeded approved rows.
- **`B02` Translation service verification**: Requires checking Bhashini ULCA/Dhruva reliability with real credentials, consolidating or deprecating `/api/translate`, and verifying pair capabilities + error handling.
- **`B03` Sthanik Gyan functional integration**: `/api/ai/place-chat` works via Groq + `loadPlaceFactsOnly`, but lacks citation metadata, language parameter support, and rate/grounding alignment.
- **`B04` Potli AI functional integration**: Works for signed-in `ai_trips`; evaluate whether guest or pre-save itinerary preview packing generation / weather refresh / edit invalidation UX needs enhancement.
- **`B05` Festival & Trip Planner integration**: Trip planner (`Orchestrator` / `ItineraryAgent`) does **not** retrieve `festivals` from DB for the trip's `start_date`–`end_date` / `destination` (Spec 13), and `reminders` has `delivery: 'not_configured'`.
- **`B06` Suraksha Shield workflows**: No backend routes, schema, or services exist (`SafetyAgent` only pulls NewsAPI headlines during trip planning).
- **`B07` Dharohar Sevak workflows**: No backend routes, schema, or services exist.
- **`B08` Karigar Connect workflows**: No backend routes, schema, or services exist.
- **`B09` Tirth Yatra functionality**: No backend routes, schema, or pilgrimage rules data exist.
- **`B10` Camera-based monument recognition**: No vision/recognition endpoint or model integration exists (`place-view` is GPS compass only).
- **`B11` Virtual Try-On & AI generation feasibility**: `services/tryOn.ts` only generates unauthenticated Pollinations.ai URLs for 12 static outfits (target 30) with no image upload/pose/fit simulation or server-side resilience.
- **`B12` Kaal Darshan backend cleanup**: Audit backend DB/content/routes for any leftover Kaal Darshan references or assets (currently none found in `apps/backend/src/`; check `apps/backend/content/`).
- **`B13` Error handling & stability**: `apps/backend/src/routes/ai.ts` (`POST /trip/brief`, `/trip/:id/edit-decision`, `/trip/:id/day-route`, `/trip/:id/edit-lock`) has inconsistent validation/error shapes on some handlers (e.g., missing UUID validation before `findTripForUser` in `edit-decision`/`day-route`/`edit-lock`), and `weather.ts` / `tripNearby.ts` use unbounded/in-memory process caches rather than Redis.

---

## 9. File Ownership Matrix (Conflict-Free Parallel Development)

To prevent merge conflicts across worktrees (`tourism-frontend`, `tourism-backend`, `tourism-qa`), agents must strictly edit only their owned paths. Changes to **Shared / Coordinated** paths must be proposed in `ARCHITECTURE.md` or the respective `*_PROGRESS.md` and synchronized before editing.

| Owner | Exclusive Paths | Progress File |
|---|---|---|
| **GPT Account 1 — Frontend** | `apps/frontend/**` (screens, components, stores, providers, hooks, `services/*`, `constants/*`, `lib/*`, `locales/*`, `assets/*`, `utils/*`) | `~/Projects/tourism-harness/FRONTEND_PROGRESS.md` |
| **GPT Account 2 — Backend** | `apps/backend/**` (`src/routes/*`, `src/services/*`, `src/tripPlanner/*`, `src/db/*`, `src/middleware/*`, `src/content/*`, `drizzle/*`, `content/*`) | `~/Projects/tourism-harness/BACKEND_PROGRESS.md` |
| **Gemini — QA & Architecture** | `~/Projects/tourism-harness/ARCHITECTURE.md`, `~/Projects/tourism-harness/QA_PROGRESS.md`, QA regression suites in `scripts/` (until `Q10` approved bugfixes/cleanups) | `~/Projects/tourism-harness/QA_PROGRESS.md` |
| **Shared / Coordinated (No unilateral edits)** | `packages/shared/**`, root `package.json`, `package-lock.json`, `turbo.json`, `tsconfig.json`, `eslint.config.js`, `.env.example`, `docker-compose.yml`, `render.yaml`, `README.md`, `docs/**` | Coordinate in `ARCHITECTURE.md` + `*_PROGRESS.md` |

### Contract Synchronization Rules
1. Backend API contract additions or payload changes in `apps/backend/src/routes/*` must be documented in Section 5 of `ARCHITECTURE.md` (or `BACKEND_PROGRESS.md`) so Frontend updates `apps/frontend/services/contracts.ts` and `apps/frontend/services/endpoints/*` cleanly.
2. Any new cross-cutting types/validators belong in `packages/shared/src/` ONLY after Backend & Frontend coordinate; rebuild `@aaroh/shared` when modified.
3. Database schema updates require a Drizzle migration under `apps/backend/drizzle/` and updating Section 6 of `ARCHITECTURE.md`.
