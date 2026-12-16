# Aaroh

India cultural tourism app — Expo frontend + Express backend in a Turborepo monorepo. Plan trips with a multi-agent AI pipeline, browse places/foods/festivals/history, and get state stories and translations.

## Prerequisites

- **Node.js** 20+
- **npm** 10+
- **Docker** + Docker Compose (Redis; optional full stack)
- **Expo Go** (or Android/iOS emulator) for the mobile app
- A **Postgres** database (e.g. [Neon](https://neon.tech)) — set `DATABASE_URL`
- **Groq** API key for trip planning and stories

Optional: Bhashini (translation/ASR), NewsAPI (safety headlines), OpenTripMap.

## What’s where

```text
aaroh/
├── apps/
│   ├── backend/                 # Express API (:3000)
│   │   ├── content/             # Curated JSON packs (cities, foods, …)
│   │   └── src/
│   │       ├── routes/          # HTTP routers under /api/*
│   │       ├── tripPlanner/     # Multi-agent trip planner (Groq + tools)
│   │       ├── services/        # Groq stories, Bhashini, translation
│   │       ├── db/              # Drizzle schema, Redis, demo seed
│   │       ├── ingest/          # Idempotent catalog ingest CLI
│   │       └── middleware/      # Clerk auth, request ids, rate limit, errors
│   └── frontend/                # Expo Router app (React Native)
│       ├── app/                 # Screens (file-based routes)
│       ├── services/            # API client + endpoint modules
│       ├── stores/              # App state (Zustand-style store)
│       └── constants/           # Trip cities, shared UI constants
├── packages/
│   └── shared/                  # Shared TypeScript contracts (@aaroh/shared)
├── docs/
│   ├── CONTENT_DB_INGEST_SPEC.md
│   ├── ai-feature-specs/        # Product specs for AI features
│   └── …                        # Plans / notes (not all tracked)
├── docker-compose.yml           # frontend, backend, redis
├── .env.example                 # Copy → .env at repo root
├── CONTRIBUTING.md
└── turbo.json
```

### Backend API surface

| Prefix | Role |
|--------|------|
| `GET /health` | Liveness |
| `/api/auth` | Clerk session check, mapped user, backend-assisted sign-up (`/session`, `/me`, `/register`) |
| `/api/places` | Places catalog |
| `/api/foods` | Foods |
| `/api/festivals` | Festivals |
| `/api/history` | History entries |
| `/api/search` | Full-text search |
| `/api/ai/trip/plan` | Multi-agent trip planner |
| `/api/ai/trip/history`, `/api/ai/trip/:id` | Saved trips (owner only) |
| `/api/ai/trip/weather-alternatives`, `/api/ai/trip/:id/edit` | Weather reroute, chat trip editor |
| `/api/ai/story` | Catalog-grounded state story |
| `/api/translate`, `/api/translation` | Bhashini translation / ASR; `/translation/phrases` saved phrases (owner only) |
| `/api/trips` | Save trip, packing list (owner only) |
| `/api/reminders` | Festival reminders (owner only) |
| `/api/passport` | Cultural Passport: GPS check-ins, badges, weekly challenge (owner only) |
| `/api/videos` | Curated, approved place videos |
| `/api/listings/hotels`, `/api/listings/restaurants` | OpenStreetMap place discovery; prices and booking availability are not live inventory |

Error bodies share one shape: `{ error, code, detail?, requestId }`; the request id is also in the `X-Request-Id` header and the access log.

Trip planner pipeline (in `apps/backend/src/tripPlanner/`): weather ∥ travel ∥ safety ∥ hotels → itinerary → deterministic budget (revise if needed) → critic.

### Frontend entry points

| Path | Screen |
|------|--------|
| `app/(auth)/login.tsx`, `register.tsx` | Clerk sign-in / sign-up |
| `app/index.tsx`, `app/welcome.tsx` | First launch → onboarding, returning launch → Home |
| `app/state-selector.tsx` | Destination |
| `app/trip-preferences.tsx` | Trip prefs → planner |
| `app/itinerary.tsx` | Rendered multi-agent plan |
| `app/story.tsx` | State story |
| `app/(tabs)/` | Tabs: Home, Explore, AI Plan, Translate, Profile (food, festivals, history are Explore pages) |
| `app/destination/[id].tsx`, `app/place-view.tsx` | Place detail, Passport check-in, GPS place view |
| `app/passport.tsx`, `app/reminders.tsx`, `app/festival/[id].tsx` | Passport, reminders, festival detail |
| `app/videos.tsx`, `app/listings.tsx` | Curated videos, hotels & restaurants |
| `services/http.ts` + `services/endpoints/` | Backend client |

Point the app at the API with `EXPO_PUBLIC_API_URL` (default `http://localhost:3000/api`).

## Free web deployment

[The Render Blueprint](render.yaml) deploys one **Free** Node web service in Singapore. Express serves the Expo web export at `/` and the API at `/api` on the same HTTPS origin. Use [Neon Free](https://neon.com/pricing) for the database. Redis is an optional cache. To enable it, set `REDIS_URL` in Render to a [free Upstash Redis TCP URL](https://upstash.com/docs/redis/quickstarts/express) beginning with `rediss://`.

1. Create a separate Neon database for the demo. From the repository root, run the following in Bash and paste its connection string when prompted. The commands create the schema and populate the tourism catalog.

   ```bash
   npm ci --include=dev
   read -rsp 'Neon demo connection string: ' AAROH_DEMO_DATABASE_URL; printf '\n'
   DATABASE_URL="${AAROH_DEMO_DATABASE_URL:?Enter the demo database URL}" npm run db:push -w backend &&
     DATABASE_URL="$AAROH_DEMO_DATABASE_URL" npm run ingest -w backend
   unset AAROH_DEMO_DATABASE_URL
   ```

2. Push the intended deploy branch to GitHub. In the [Render dashboard](https://dashboard.render.com/), select **New → Blueprint** and connect that repository and branch. Use `render.yaml` from the repository root.
3. Enter `DATABASE_URL`, `GROQ_API_KEY`, `CLERK_SECRET_KEY` and `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. Use a matching Clerk key pair from a separate development instance for demo accounts and a [Groq Free-tier key](https://console.groq.com/docs/rate-limits). For production sign-in, [configure a Clerk production instance and your own domain](https://clerk.com/docs/guides/development/deployment/production). Bhashini translation and microphone transcription require `BHASHINI_USER_ID` and `BHASHINI_API_KEY`. Put credentials in Render's Environment settings, keeping only the Clerk publishable key in `EXPO_PUBLIC_*`.
4. Open the assigned `onrender.com` link. The Blueprint uses that origin for Clerk session checks. If you add a custom domain, set `CLERK_AUTHORIZED_PARTIES` to its HTTPS origin. Check `/health`, `/health/ready`, a catalog screen and sign-in before sharing. `/health/ready` reports `redis: not_configured` when caching is disabled.

Render sleeps after 15 minutes of inactivity. The first visit after sleep can take about a minute. Keep the workspace without a payment method if you want quotas to pause service or builds instead of incurring overage charges. Free Render Postgres expires after 30 days. [Render Free limits](https://render.com/docs/free)

For a live demo from your own machine, build the same single-origin bundle. Supply the Clerk publishable key in your shell or `apps/frontend/.env` and use the local backend configuration described below.

```bash
npm run build -w @aaroh/shared
npm run build -w backend
EXPO_PUBLIC_API_URL=/api npm run build -w frontend -- --max-workers 2
WEB_DIST_DIR=../frontend/dist PORT=3000 npm start -w backend
```

In a second terminal, run `cloudflared tunnel --url http://localhost:3000` for a [temporary Cloudflare URL](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), or `ngrok http 3000` for an [assigned ngrok URL](https://ngrok.com/docs/pricing-limits/free-plan-limits). Keep the server and tunnel running while people use the link. If `CLERK_AUTHORIZED_PARTIES` is set locally, include the tunnel's HTTPS origin for sign-in.

## Quick start

### 1. Clone and install

```bash
git clone <repo-url> aaroh
cd aaroh
npm install
cp .env.example .env
```

Edit `.env` — at minimum:

```bash
DATABASE_URL="postgresql://…"
GROQ_API_KEY=…
REDIS_URL=redis://localhost:6379   # local Redis; use redis://redis:6379 inside Compose
EXPO_PUBLIC_API_URL=http://localhost:3000/api
CLERK_SECRET_KEY=sk_test_…          # backend verifies Clerk session tokens
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_…
```

Apply migrations after pulling (`0004` adds the Clerk id mapping and the phrases, reminders, videos and passport tables): `npm run db:push -w backend`.

Signed-in trip plans are saved on `POST /api/ai/trip/plan` and listed from Profile → My trips.

For a **physical device**, use your machine’s LAN IP instead of `localhost` (e.g. `http://192.168.1.10:3000/api`). Android emulator often needs `http://10.0.2.2:3000/api`.

### 2. Database

From `apps/backend`:

```bash
cd apps/backend
npm run db:push      # apply Drizzle schema
# optional: demo seed (WIPES catalog tables) / Drizzle studio
# npm run db:seed -- --wipe
npm run db:studio

# catalog ingest (idempotent; not the demo seed)
npm run ingest:dry
npm run ingest
```

### 3. Redis

```bash
docker compose up redis -d
```

Or run Redis another way and set `REDIS_URL` accordingly.

### 4. Backend (local)

From the **repo root**:

```bash
npm run dev -- --filter=backend
# or: cd apps/backend && npm run dev
```

API: [http://localhost:3000](http://localhost:3000) — check `GET /health`.

### 5. Frontend

```bash
cd apps/frontend
npm start          # Expo (LAN). Use npm run start:tunnel if Expo Go is on another network
# or: npm run android | npm run ios | npm run web
```

Ensure `EXPO_PUBLIC_API_URL` matches how the device/emulator reaches the backend.

### Docker Compose (full stack)

```bash
cp .env.example .env   # REDIS_URL=redis://redis:6379 for in-compose backend
docker compose up --build
```

- Backend: `http://localhost:3000`
- Frontend Expo: `http://localhost:8081`
- Redis: `localhost:6379`

## Common scripts

| Command | Where | What |
|---------|--------|------|
| `npm run dev` | root | Turbo `dev` for workspaces |
| `npm run build` | root | Turbo build |
| `npm run lint` | root | Lint workspaces |
| `npm run dev` | `apps/backend` | `ts-node-dev` API |
| `npm run db:push` | `apps/backend` | Push schema to Postgres |
| `npm run ingest` / `ingest:dry` | `apps/backend` | Catalog ingest (Wikidata/Wikipedia + JSON packs) |
| `npm run db:seed -- --wipe` | `apps/backend` | Demo fixture only (deletes catalog tables) |
| `npm start` | `apps/frontend` | Expo start |

## Docs

- [Content DB ingest spec](docs/CONTENT_DB_INGEST_SPEC.md) — catalog / ingest expectations
- [Catalog ingest ops](docs/CONTENT_INGEST.md) — how to run ingest (jobs, dry-run, env)
- [AI specs 01–04](docs/AI_SPECS_01-04_IMPLEMENTATION.md) — grounded planner, stories, weather reroute, chat trip editor
- [Spec coverage + measurements](docs/CONTENT_AI_SPEC_COVERAGE.md) — review PDF items mapped to code, eval results, open decisions
- [Technical spec v1.0 coverage](docs/TECH_SPEC_V1_COVERAGE.md) — Detailed Technical Specification v1.0 mapped to code, tests and the open decision gates
- [AI feature specs](docs/ai-feature-specs/README.md) — product sheets for AI capabilities
- [Contributing](CONTRIBUTING.md) — branch, commit, and PR conventions

## License

Private / unpublished unless noted otherwise.

## Professor demonstration

Run `npm run demo:start` and open `http://localhost:8082/demo`. The runner matches the API port to the existing frontend configuration. See [the seven-minute guide](project-tracking/DEMO_GUIDE.md) for verified journeys and honest preview limits. Actual browser results are in [TEST_RESULTS.md](project-tracking/TEST_RESULTS.md).

`npm run test:browser` uses an optional isolated Playwright installation; setup and live-AI switches are documented in the demo guide. No deployment is performed.
