# Potli AI — Implementation Plan

> **Feature:** “Get my packing list” button on a generated trip itinerary  
> **Audience:** Backend + frontend developers  
> **Stack:** Expo (frontend), Express + Drizzle + Neon (backend), Groq (LLM), Upstash Redis (cache)  
> **Status:** Ready for implementation  
> **Last updated:** August 2026

---

## Table of contents

1. [Overview](#1-overview)
2. [Goals & non-goals](#2-goals--non-goals)
3. [Architecture](#3-architecture)
4. [Prerequisites](#4-prerequisites)
5. [Data model](#5-data-model)
6. [API specification](#6-api-specification)
7. [Backend implementation](#7-backend-implementation)
8. [LLM service (Potli)](#8-llm-service-potli)
9. [Caching & invalidation](#9-caching--invalidation)
10. [Frontend implementation](#10-frontend-implementation)
11. [Integration with trip planner](#11-integration-with-trip-planner)
12. [Security, rate limits & cost](#12-security-rate-limits--cost)
13. [Testing plan](#13-testing-plan)
14. [Implementation phases & estimates](#14-implementation-phases--estimates)
15. [Developer task checklist](#15-developer-task-checklist)
16. [Future extensions](#16-future-extensions)

---

## 1. Overview

After a user generates a trip itinerary, they can tap **“Get my packing list”** (Potli). The backend builds a structured packing checklist from the **cached trip data** (itinerary, weather, month, activities). The result is **persisted in the database** and **cached in Redis** so the same LLM call is never repeated unless the trip inputs change.

**User flow:**

```
Trip generated → saved to DB (tripId) → Itinerary screen
  → user taps "Get my packing list"
  → POST /api/trips/:id/packing-list
  → returns cached list OR generates once and stores
  → Packing list screen with categorized checklist
```

---

## 2. Goals & non-goals

### Goals

- One-tap packing list from the itinerary screen.
- Backend derives the list from stored itinerary + weather + preferences.
- **DB-first cache:** second request is served from DB (<200ms).
- **Redis secondary cache** for hot reads.
- Structured JSON response suitable for UI (categories, checkboxes, tips, warnings).
- Graceful fallback if LLM fails (rule-based template list).

### Non-goals (v1)

- Shopping / affiliate links.
- Wardrobe photo recognition.
- Per-family-member lists (one list per trip in v1).
- Regenerating the full itinerary from the packing screen.
- PDF export (v1.1).

---

## 3. Architecture

### 3.1 Service placement

**Potli lives in `apps/backend`**, not the multi-agent trip-planner service.

| Option | Pros | Cons |
|--------|------|------|
| **Main backend (recommended)** | Single DB for trips + packing; consistent with places/foods APIs; simple auth | Requires trip to be saved after planner runs |
| Trip-planner-api | Co-located with weather agent | Splits trip derivatives across services |

### 3.2 Sequence diagram

```
┌─────────┐     ┌──────────────┐     ┌─────────┐     ┌───────┐     ┌──────┐
│ Expo App│     │ apps/backend │     │  Neon   │     │ Redis │     │ Groq │
└────┬────┘     └──────┬───────┘     └────┬────┘     └───┬───┘     └──┬───┘
     │ POST /trips/:id/packing-list       │                │            │
     │─────────────────>│                  │                │            │
     │                  │ SELECT ai_trips  │                │            │
     │                  │─────────────────>│                │            │
     │                  │<─────────────────│                │            │
     │                  │                  │                │            │
     │         [if packing_list exists AND hash matches]   │            │
     │                  │── return cached ─────────────────────────────────>│
     │<─────────────────│                  │                │            │
     │                  │                  │                │            │
     │         [else check Redis potli:{tripId}:{hash}]    │            │
     │                  │──────────────────────────────────>│            │
     │                  │<──────────────────────────────────│            │
     │                  │                  │                │            │
     │         [else generate via Groq]    │                │            │
     │                  │────────────────────────────────────────────────>│
     │                  │<────────────────────────────────────────────────│
     │                  │ UPDATE ai_trips  │                │            │
     │                  │─────────────────>│                │            │
     │                  │ SET redis key    │                │            │
     │                  │──────────────────────────────────>│            │
     │<─────────────────│                  │                │            │
```

---

## 4. Prerequisites

Before implementing Potli, ensure:

1. **Trip persistence** — After the multi-agent trip planner returns, the frontend (or planner callback) saves the full plan via `POST /api/trips` and receives a `tripId`.
2. **Itinerary route** — Itinerary screen receives `tripId` as a route param: `/itinerary?tripId=<uuid>`.
3. **Environment** — `GROQ_API_KEY` set on backend; `EXPO_PUBLIC_API_URL` on frontend.
4. **Shared types** — `packages/shared` is importable from both apps.

---

## 5. Data model

### 5.1 Database migration

Extend the existing `ai_trips` table:

```sql
ALTER TABLE ai_trips
  ADD COLUMN IF NOT EXISTS packing_list JSONB,
  ADD COLUMN IF NOT EXISTS packing_list_hash TEXT,
  ADD COLUMN IF NOT EXISTS packing_list_generated_at TIMESTAMPTZ;
```

### 5.2 Drizzle schema (`apps/backend/src/db/schema.ts`)

Add to the existing `aiTrips` table definition:

```ts
packingList: jsonb('packing_list'),
packingListHash: text('packing_list_hash'),
packingListGeneratedAt: timestamp('packing_list_generated_at', { withTimezone: true }),
```

### 5.3 Shared types (`packages/shared/src/trip/packingList.ts`)

```ts
export type PackingCategory =
  | 'clothing'
  | 'footwear'
  | 'toiletries'
  | 'health'
  | 'electronics'
  | 'documents'
  | 'accessories'
  | 'misc';

export interface PackingItem {
  id: string;              // uuid — stable for UI checkboxes
  name: string;            // e.g. "Light cotton kurta"
  quantity: string;        // e.g. "2-3", "1 pair"
  category: PackingCategory;
  reason?: string;         // e.g. "Jaipur in March — warm days, cool evenings"
  essential: boolean;      // passport, meds, chargers, etc.
  weatherLinked?: boolean; // true if derived from forecast
}

export interface PackingList {
  tripId: string;
  title: string;           // e.g. "Rajasthan · 5 days · March"
  summary: string;         // 1–2 sentence overview
  items: PackingItem[];
  tips: string[];          // cultural / practical tips
  warnings: string[];      // monsoon, altitude, temple dress codes, festival crowds
  generatedAt: string;     // ISO 8601
  cached: boolean;         // true if served from DB/Redis without LLM call
  inputHash: string;       // for debugging cache invalidation
}
```

### 5.4 Trip save payload (prerequisite endpoint)

```ts
export interface SaveTripPayload {
  budget: number;
  duration: number;
  preferences: {
    month?: string;
    destination?: string;
    travelStyle?: string[];
    groupType?: string;
    startCity?: string;
    interests?: string[];
    [key: string]: unknown;
  };
  itinerary: Record<string, unknown>; // full multi-agent planner response
}
```

---

## 6. API specification

Base path: `/api/trips` (mounted under existing `/api` prefix).

### 6.1 Endpoints summary

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/trips` | optional (`optionalAuth`) | Save trip after planner returns |
| `GET` | `/api/trips/:id` | optional | Get trip + itinerary |
| `GET` | `/api/trips/:id/packing-list` | optional | Return cached packing list or `404` |
| `POST` | `/api/trips/:id/packing-list` | optional | Get cached or generate packing list |
| `POST` | `/api/trips/:id/packing-list/refresh` | optional | Force regenerate (v1.1) |

**Primary button flow uses:** `POST /api/trips/:id/packing-list`

---

### 6.2 `POST /api/trips`

Save a newly generated trip.

**Request:**

```http
POST /api/trips
Content-Type: application/json
Authorization: Bearer <clerk-jwt>   # optional

{
  "budget": 25000,
  "duration": 5,
  "preferences": {
    "month": "March",
    "destination": "Rajasthan",
    "travelStyle": ["Culture", "Food Tour"],
    "groupType": "Couple",
    "startCity": "Delhi"
  },
  "itinerary": { /* full planner JSON */ }
}
```

**Response `201`:**

```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "userId": "user_abc123",
    "budget": 25000,
    "duration": 5,
    "preferences": { ... },
    "generatedItinerary": { ... },
    "packingList": null,
    "createdAt": "2026-08-24T14:00:00.000Z"
  }
}
```

---

### 6.3 `GET /api/trips/:id`

**Response `200`:** Full trip row including `generatedItinerary` and `packingList` if present.

**Response `404`:** `{ "error": "Trip not found" }`

---

### 6.4 `POST /api/trips/:id/packing-list`

Generate or return cached packing list. **Idempotent** when trip inputs unchanged.

**Request:**

```http
POST /api/trips/550e8400-e29b-41d4-a716-446655440000/packing-list
Content-Type: application/json

{}
```

**Optional body (v1.1):**

```json
{
  "force": false,
  "extras": {
    "hasKids": true,
    "medications": ["inhaler"]
  }
}
```

**Response `200`:**

```json
{
  "data": {
    "tripId": "550e8400-e29b-41d4-a716-446655440000",
    "title": "Rajasthan Heritage · 5 days",
    "summary": "Pack light layers for warm days and cool desert nights.",
    "items": [
      {
        "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "name": "Cotton kurtas / breathable tops",
        "quantity": "3-4",
        "category": "clothing",
        "reason": "March in Jaipur averages 32°C",
        "essential": false,
        "weatherLinked": true
      },
      {
        "id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
        "name": "Government ID / Aadhaar or passport",
        "quantity": "1",
        "category": "documents",
        "essential": true
      }
    ],
    "tips": [
      "Carry a dupatta or scarf for temple visits",
      "Keep a reusable water bottle — many forts have long walks"
    ],
    "warnings": [
      "Holi falls during your visit — protect electronics and pack old clothes"
    ],
    "generatedAt": "2026-08-24T14:05:00.000Z",
    "cached": false,
    "inputHash": "8f3a2b1c9d4e5f60"
  }
}
```

**Error responses:**

| Status | Body | When |
|--------|------|------|
| `404` | `{ "error": "Trip not found" }` | Invalid `tripId` |
| `422` | `{ "error": "Trip has no itinerary yet" }` | `generated_itinerary` is null |
| `429` | `{ "error": "Too many packing list requests" }` | Rate limit exceeded |
| `502` | `{ "error": "Packing list generation failed", "detail": "..." }` | Groq failure after retry |
| `503` | `{ "error": "LLM not configured" }` | Missing `GROQ_API_KEY` |

---

### 6.5 `GET /api/trips/:id/packing-list`

Return cached list only (no generation).

**Response `200`:** Same `data` shape as POST.  
**Response `404`:** Trip not found, or packing list not yet generated.

---

## 7. Backend implementation

### 7.1 File structure

```
apps/backend/src/
├── routes/
│   └── trips.ts              # NEW — trip CRUD + packing-list endpoints
├── services/
│   └── potli.ts              # NEW — LLM call, parse, validate, fallback
├── validators/
│   └── packingList.ts        # NEW — Zod schemas for request/response
└── db/
    └── schema.ts             # MODIFY — add packing columns

packages/shared/src/
└── trip/
    ├── packingList.ts        # NEW — shared TypeScript types
    └── index.ts              # NEW — re-exports
```

### 7.2 Register router (`apps/backend/src/routes/index.ts`)

```ts
import tripsRouter from './trips';

router.use('/trips', tripsRouter);
```

### 7.3 Route handler logic (`routes/trips.ts`)

Pseudocode for `POST /:id/packing-list`:

```ts
router.post('/:id/packing-list', optionalAuth, potliLimiter, async (req, res, next) => {
  try {
    const [trip] = await db.select().from(aiTrips).where(eq(aiTrips.id, req.params.id)).limit(1);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    const itinerary = trip.generatedItinerary;
    if (!itinerary) return res.status(422).json({ error: 'Trip has no itinerary yet' });

    const inputHash = buildPackingInputHash(trip);
    const force = req.body?.force === true;

    // 1. DB cache hit
    if (trip.packingList && trip.packingListHash === inputHash && !force) {
      return res.json({ data: { ...trip.packingList, cached: true } });
    }

    // 2. Redis cache hit
    const redisKey = `potli:${trip.id}:${inputHash}`;
    const cached = await cacheGet(redisKey);
    if (cached && !force) {
      return res.json({ data: { ...cached, cached: true } });
    }

    // 3. Generate via Groq
    const packingList = await generatePackingList(trip, inputHash);

    // 4. Persist to DB
    await db.update(aiTrips).set({
      packingList,
      packingListHash: inputHash,
      packingListGeneratedAt: new Date(),
    }).where(eq(aiTrips.id, trip.id));

    // 5. Cache in Redis (7 days)
    await cacheSet(redisKey, packingList, 7 * 24 * 60 * 60);

    res.json({ data: { ...packingList, cached: false } });
  } catch (err) {
    next(err);
  }
});
```

### 7.4 Input hash function

File: `apps/backend/src/services/potli.ts`

```ts
import { createHash } from 'crypto';

export function buildPackingInputHash(trip: AiTripRow): string {
  const itinerary = trip.generatedItinerary as PlannerItinerary;
  const payload = {
    duration: trip.duration,
    month: trip.preferences?.month,
    destinations: extractCities(itinerary),
    activities: extractActivities(itinerary),
    weather: itinerary?.weather,
    travelStyle: trip.preferences?.travelStyle,
    groupType: trip.preferences?.groupType,
  };
  return createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
    .slice(0, 16);
}
```

**Regenerate packing list when any of these change.** Do not regenerate for unrelated chat messages unless they modify activities/destinations/weather context.

### 7.5 Extract helpers

```ts
function extractCities(itinerary: PlannerItinerary): string[] {
  const days = itinerary?.days ?? [];
  return [...new Set(days.map((d) => d.city).filter(Boolean))];
}

function extractActivities(itinerary: PlannerItinerary): string[] {
  const days = itinerary?.days ?? [];
  return days.flatMap((d) => d.activities ?? []);
}
```

---

## 8. LLM service (Potli)

### 8.1 Model selection

| Model | Use case |
|-------|----------|
| `gemma2-9b-it` | Default — fast, low cost, sufficient for checklists |
| `llama-3.3-70b-versatile` | Fallback if quality is insufficient |

Use `response_format: { type: 'json_object' }` (same pattern as existing `services/groq.ts`).

### 8.2 System prompt

```
You are Potli, an expert India travel packing assistant.

Given a trip itinerary, weather summary, month, cities, and activities, respond ONLY with a JSON object in this exact shape:
{
  "title": "string",
  "summary": "string",
  "items": [{
    "name": "string",
    "quantity": "string",
    "category": "clothing" | "footwear" | "toiletries" | "health" | "electronics" | "documents" | "accessories" | "misc",
    "reason": "string or null",
    "essential": boolean,
    "weatherLinked": boolean
  }],
  "tips": ["string"],
  "warnings": ["string"]
}

Rules:
- Include 15–35 practical items for the trip duration
- Respect Indian context: temple dress codes, monsoon gear, altitude layers, festival crowds
- Mark essential items: ID, tickets, medications, phone charger, wallet
- Quantities must match trip duration (e.g. "3-4" tops for 5 days)
- Reuse and expand any packing_tips already provided in the weather data
- No shopping links, no markdown, no preamble — only valid JSON
```

### 8.3 User prompt template

Build from stored trip:

```ts
const userPrompt = `Plan a packing list for this India trip:

Duration: ${trip.duration} days
Month: ${trip.preferences?.month ?? 'unknown'}
Budget: ₹${trip.budget?.toLocaleString('en-IN') ?? 'flexible'}
Travel style: ${(trip.preferences?.travelStyle ?? []).join(', ') || 'general'}
Group: ${trip.preferences?.groupType ?? 'solo'}

Cities: ${cities.join(', ')}

Weather summary: ${itinerary.weather?.summary ?? 'not available'}
Weather alerts: ${JSON.stringify(itinerary.weather?.alerts ?? [])}
Existing packing tips from planner: ${JSON.stringify(itinerary.weather?.packing_tips ?? [])}

Daily plan:
${days.map((d) => `Day ${d.day} — ${d.city}: ${(d.activities ?? []).join('; ')}${d.weather_note ? ` (${d.weather_note})` : ''}`).join('\n')}
`;
```

### 8.4 Post-processing pipeline

After LLM response:

1. `JSON.parse` the content.
2. Validate with Zod schema (`validators/packingList.ts`).
3. Assign `uuid` to each item if `id` missing.
4. Set `tripId`, `generatedAt`, `inputHash`, `cached: false` on the root object.
5. Deduplicate items by normalized name (lowercase trim).
6. Cap at 40 items (drop lowest-priority misc items if over).
7. On Zod/parse failure: call `generateFallbackPackingList(trip)` (rule-based templates).

### 8.5 Fallback templates (required)

If Groq fails twice, return a deterministic list based on trip type:

| Detected context | Template additions |
|------------------|-------------------|
| `precipitation` / monsoon alert | Rain jacket, umbrella, quick-dry clothes, waterproof bag |
| Hill stations (Shimla, Manali, etc.) | Warm layers, lip balm, motion sickness meds |
| Beach / Goa / Kerala coast | Sunscreen, swimwear, sandals, insect repellent |
| Pilgrimage / temple activities | Modest clothing, dupatta, no leather note in warnings |
| Desert / Rajasthan summer | Sun hat, cotton clothes, electrolytes, sunglasses |

---

## 9. Caching & invalidation

### 9.1 Cache layers

| Layer | Key | TTL | Purpose |
|-------|-----|-----|---------|
| PostgreSQL (`ai_trips.packing_list`) | per `tripId` + `packing_list_hash` | Permanent until invalidated | Source of truth |
| Redis | `potli:{tripId}:{inputHash}` | 7 days | Fast repeat reads |

### 9.2 Invalidation rules

| Event | Action |
|-------|--------|
| User opens packing list, hash unchanged | Return DB cache (`cached: true`) |
| Itinerary updated (chat optimize, new activities) | New hash → regenerate on next POST |
| User taps "Refresh" (v1.1) | `force: true` → skip cache |
| Trip deleted | Packing list deleted with row |

### 9.3 What NOT to cache separately

Do not call the LLM again for weather — reuse `itinerary.weather` from the stored trip.

---

## 10. Frontend implementation

### 10.1 File structure

```
apps/frontend/
├── app/
│   ├── itinerary.tsx                    # MODIFY — add action bar + PotliButton
│   └── packing-list/
│       └── [tripId].tsx                   # NEW — full packing list screen
├── components/
│   └── potli/
│       ├── PotliButton.tsx
│       ├── PackingListView.tsx
│       ├── PackingCategorySection.tsx
│       ├── PackingItemRow.tsx
│       └── PackingSkeleton.tsx
├── services/
│   └── endpoints/
│       └── trips.ts                       # NEW
└── hooks/
    └── usePackingList.ts                  # NEW
```

### 10.2 API client (`services/endpoints/trips.ts`)

```ts
import api from '../../lib/api';
import type { PackingList } from '@aaroh/shared/trip/packingList';
import type { SaveTripPayload } from '@aaroh/shared/trip/packingList';

export async function saveTrip(payload: SaveTripPayload, signal?: AbortSignal) {
  const { data } = await api.post('/trips', payload, { signal });
  return data.data;
}

export async function getTrip(tripId: string, signal?: AbortSignal) {
  const { data } = await api.get(`/trips/${tripId}`, { signal });
  return data.data;
}

export async function getOrCreatePackingList(tripId: string, signal?: AbortSignal): Promise<PackingList> {
  const { data } = await api.post(`/trips/${tripId}/packing-list`, {}, { signal });
  return data.data;
}

export async function getPackingList(tripId: string, signal?: AbortSignal): Promise<PackingList | null> {
  try {
    const { data } = await api.get(`/trips/${tripId}/packing-list`, { signal });
    return data.data;
  } catch {
    return null;
  }
}
```

Export from `services/endpoints/index.ts`.

### 10.3 Hook (`hooks/usePackingList.ts`)

```ts
import { useCallback, useState } from 'react';
import { getOrCreatePackingList } from '../services/endpoints/trips';
import type { PackingList } from '@aaroh/shared/trip/packingList';

type State = 'idle' | 'loading' | 'success' | 'error';

export function usePackingList(tripId: string | null) {
  const [state, setState] = useState<State>('idle');
  const [list, setList] = useState<PackingList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    if (!tripId) return;
    setState('loading');
    setError(null);
    try {
      const data = await getOrCreatePackingList(tripId);
      setList(data);
      setState('success');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load packing list');
      setState('error');
    }
  }, [tripId]);

  return { list, state, error, fetchList, isLoading: state === 'loading' };
}
```

Alternatively use `@tanstack/react-query` `useMutation` if that is the project convention.

### 10.4 Itinerary screen changes (`app/itinerary.tsx`)

**Add sticky action bar below trip hero:**

```
┌─────────────────────────────────────────┐
│  Rajasthan · 5 days · ₹24,000          │
│  [weather summary strip]                │
├─────────────────────────────────────────┤
│  🧳 Pack    💬 Optimize    📤 Share     │
└─────────────────────────────────────────┘
```

**`PotliButton` responsibilities:**

1. If `tripId` is missing → call `saveTrip()` first, then navigate.
2. Navigate to `/packing-list/[tripId]`.
3. Show loading state: "Potli is packing for you…"
4. Disable button while saving trip or loading.

```tsx
// components/potli/PotliButton.tsx
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { saveTrip } from '../../services/endpoints/trips';
import PressableScale from '../common/PressableScale';

type Props = {
  tripId: string | null;
  plan: unknown;           // full planner response
  preferences: SaveTripPayload['preferences'];
  budget: number;
  duration: number;
};

export default function PotliButton({ tripId, plan, preferences, budget, duration }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    setLoading(true);
    try {
      let id = tripId;
      if (!id) {
        const saved = await saveTrip({ budget, duration, preferences, itinerary: plan });
        id = saved.id;
      }
      router.push(`/packing-list/${id}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PressableScale onPress={handlePress} disabled={loading}>
      {/* label: loading ? 'Packing…' : '🧳 Get my packing list' */}
    </PressableScale>
  );
}
```

### 10.5 Packing list screen (`app/packing-list/[tripId].tsx`)

**On mount:** call `fetchList()` from `usePackingList(tripId)`.

**Layout:**

```
┌─────────────────────────────────────────┐
│  ← Back          Potli                  │
├─────────────────────────────────────────┤
│  [Summary card]                         │
│  Title + 1-2 line AI summary            │
│  Badge: "From your saved trip" if cached│
├─────────────────────────────────────────┤
│  ⚠️ Warnings (if any)                   │
├─────────────────────────────────────────┤
│  👕 Clothing (8)          [collapse]    │
│    ☐ Cotton kurtas (3-4)                │
│    ☐ Light jacket (1)                   │
│  👟 Footwear (2)                        │
│  🧴 Toiletries (6)                      │
│  ...                                    │
├─────────────────────────────────────────┤
│  💡 Tips                                │
├─────────────────────────────────────────┤
│  [Copy list]  [Share]                   │
└─────────────────────────────────────────┘
```

**`PackingItemRow`:**

- Checkbox (local state; persist checked IDs in `AsyncStorage` key `potli:checked:{tripId}`)
- Item name + quantity on one line
- Tap to expand `reason` text
- `essential` items show a small badge

**Category icons:**

| Category | Icon |
|----------|------|
| clothing | 👕 |
| footwear | 👟 |
| toiletries | 🧴 |
| health | 💊 |
| electronics | 🔌 |
| documents | 📄 |
| accessories | 🎒 |
| misc | 📦 |

### 10.6 UX copy

| State | User-facing text |
|-------|------------------|
| Loading | "Potli is packing for your trip…" |
| Cached | "Ready — based on your saved itinerary" |
| Fresh | "Fresh list for your trip" |
| Error | "Couldn't generate your packing list. Tap to try again." |
| Empty warnings | Hide warnings section |

### 10.7 Copy / share actions

**Copy list:** Format as plain text:

```
Potli — Rajasthan · 5 days

CLOTHING
☐ Cotton kurtas (3-4)
☐ Light jacket (1)

DOCUMENTS
☐ Government ID (1)
...
```

**Share:** Use React Native `Share.share()` with the same text.

### 10.8 Route params

| Route | Params |
|-------|--------|
| `/itinerary` | `?tripId=<uuid>` (optional on first load; set after save) |
| `/packing-list/[tripId]` | `tripId` from dynamic segment |

---

## 11. Integration with trip planner

The multi-agent planner already returns weather data. **Reuse it — do not make a separate weather API call for Potli.**

| Planner field | Potli usage |
|---------------|-------------|
| `plan.weather.summary` | User prompt context |
| `plan.weather.alerts` | Map to `warnings[]` (merge with LLM output) |
| `plan.weather.packing_tips` | Seed LLM prompt; display as "From weather" if repeated |
| `plan.days[].weather_note` | Per-day context in user prompt |
| `plan.days[].activities` | Activity-based items (trek shoes, temple scarf, etc.) |
| `plan.days[].city` | Destination context |

**After planner returns (update `trip-preferences.tsx` or itinerary loader):**

```ts
const plan = await planTrip(preferences);          // trip-planner-api
const saved = await saveTrip({                     // apps/backend
  budget, duration, preferences, itinerary: plan,
});
router.push({ pathname: '/itinerary', params: { tripId: saved.id } });
```

---

## 12. Security, rate limits & cost

### 12.1 Rate limiting

Add to `apps/backend/src/middleware/rateLimit.ts`:

```ts
export const potliLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 20,                    // per tripId or IP
  keyGenerator: (req) => req.params?.id ?? req.ip ?? 'unknown',
  message: { error: 'Too many packing list requests' },
});
```

Additional safeguard: max 5 generations per `tripId` per hour (track in Redis counter if needed).

### 12.2 Auth (v1 vs v2)

| Version | Behavior |
|---------|----------|
| v1 | `optionalAuth` — trip IDs are UUIDs (unguessable) |
| v2 | Require auth; verify `trip.userId === req.auth.userId` on GET/POST |

### 12.3 Cost control

- One LLM call per unique `inputHash` per trip.
- Use `gemma2-9b-it` (~500 tokens in, ~800 out).
- Estimated: <1 Groq call per trip in normal usage.

### 12.4 PII

Do not send user email/name to Groq. Send only itinerary context (cities, activities, weather, preferences).

---

## 13. Testing plan

### 13.1 Backend unit tests

| Test | Expected |
|------|----------|
| `buildPackingInputHash` same inputs → same hash | Pass |
| Hash changes when activities change | Pass |
| Hash unchanged when only `packingList` changes | Pass |
| Zod rejects malformed LLM JSON | Falls back to template |
| `POST packing-list` cache hit | `cached: true`, no Groq call (mock) |
| `POST packing-list` cache miss | Groq called once, DB updated |
| Missing trip | 404 |
| Trip without itinerary | 422 |
| Rate limit exceeded | 429 |

### 13.2 Backend integration tests (Supertest)

```ts
describe('POST /api/trips/:id/packing-list', () => {
  it('returns cached list on second request', async () => { ... });
  it('regenerates when itinerary is updated', async () => { ... });
});
```

### 13.3 Frontend tests

| Test | Expected |
|------|----------|
| PotliButton without tripId | Calls saveTrip, then navigates |
| PotliButton with tripId | Navigates directly |
| Packing screen loading | Shows skeleton |
| Packing screen success | Renders categories |
| Packing screen error | Shows retry button |
| Checkbox state | Persists in AsyncStorage across remounts |

### 13.4 Manual QA scenarios

| Trip type | Expected packing items |
|-----------|------------------------|
| Kerala monsoon (June) | Rain gear, quick-dry clothes, umbrella |
| Kedarnath pilgrimage | Warm layers, altitude warning, modest temple clothing |
| Goa beach | Sunscreen, swimwear, sandals |
| Delhi winter (December) | Jacket, warm layers, lip balm |
| Rajasthan March | Cotton clothes, sun hat, sunglasses |
| Trip during Diwali | Crowd warning, modest festive clothing note |

### 13.5 curl smoke test

```bash
# 1. Save trip
curl -X POST http://localhost:3000/api/trips \
  -H "Content-Type: application/json" \
  -d '{"budget":20000,"duration":5,"preferences":{"month":"March","destination":"Rajasthan"},"itinerary":{"weather":{"summary":"Warm and dry","alerts":[],"packing_tips":["Light cotton"]},"days":[{"day":1,"city":"Jaipur","activities":["Amber Fort","Old City food walk"]}]}}'

# 2. Generate packing list (use id from step 1)
curl -X POST http://localhost:3000/api/trips/<TRIP_ID>/packing-list

# 3. Verify cache (should return cached: true)
curl -X POST http://localhost:3000/api/trips/<TRIP_ID>/packing-list
```

---

## 14. Implementation phases & estimates

| Phase | Scope | Estimate (1 dev) |
|-------|--------|------------------|
| **Phase 1 — Database & Shared Core** | Migrations, Drizzle schema, shared TypeScript types | 1 day |
| **Phase 2 — Backend LLM Integration** | `potli.ts` service, Groq integration, Zod validators, fallback templates | 1.5 days |
| **Phase 3 — Backend API** | `trips` routes, cache integration, rate limits, save trip endpoint | 1.5 days |
| **Phase 4 — Frontend Infrastructure** | API client, hook, itinerary wiring, `PotliButton` navigation | 1 day |
| **Phase 5 — Frontend UI & Polish** | Packing screen components, loading skeletons, copy/share, checkbox persistence | 2 days |

**Total v1:** approximately **7 developer days**.

### Recommended order

1. Shared types + DB migration (Phase 1)
2. `services/potli.ts` + Zod validators + Fallbacks (Phase 2)
3. `POST /api/trips` and packing list API endpoints (Phase 3)
4. Frontend API client, hook, and save-trip wiring (Phase 4)
5. `PotliButton` and navigation logic (Phase 4)
6. Packing list UI screen and components (Phase 5)
7. Polish: Error states, skeletons, copy/share (Phase 5)

---

## 15. Developer task checklist

### Backend

- [ ] Create migration: add `packing_list`, `packing_list_hash`, `packing_list_generated_at` to `ai_trips`
- [ ] Update Drizzle schema
- [ ] Add `packages/shared/src/trip/packingList.ts` types
- [ ] Implement `buildPackingInputHash()`, `extractCities()`, `extractActivities()`
- [ ] Implement `services/potli.ts` (Groq call, Zod validation, UUID assignment, fallback)
- [ ] Add `validators/packingList.ts` (Zod schemas)
- [ ] Create `routes/trips.ts`:
  - [ ] `POST /trips`
  - [ ] `GET /trips/:id`
  - [ ] `GET /trips/:id/packing-list`
  - [ ] `POST /trips/:id/packing-list`
- [ ] Add `potliLimiter` to `middleware/rateLimit.ts`
- [ ] Register `/trips` router in `routes/index.ts`
- [ ] Write unit + integration tests
- [ ] Verify with curl smoke tests

### Frontend

- [ ] Add `services/endpoints/trips.ts`
- [ ] Export from `services/endpoints/index.ts`
- [ ] Save trip after planner in `trip-preferences.tsx` (or itinerary loader)
- [ ] Pass `tripId` to itinerary route
- [ ] Create `components/potli/PotliButton.tsx`
- [ ] Add action bar to `app/itinerary.tsx`
- [ ] Create `app/packing-list/[tripId].tsx`
- [ ] Create `PackingListView`, `PackingCategorySection`, `PackingItemRow`, `PackingSkeleton`
- [ ] Implement `usePackingList` hook
- [ ] Checkbox persistence via AsyncStorage
- [ ] Copy list + Share actions
- [ ] Loading, error, and cached badge states
- [ ] Manual QA on all scenario trips

### DevOps / config

- [ ] Confirm `GROQ_API_KEY` in backend `.env` and Render/staging
- [ ] No new frontend env vars required
- [ ] Run Drizzle migration on Neon staging + production

---

## 16. Future extensions

These are **out of scope for v1** but the schema and API are designed to support them:

| Feature | How it connects |
|---------|-----------------|
| Trip chat optimize | Updating `generated_itinerary` changes `inputHash` → packing list auto-regenerates on next open |
| Place detail sheet | Filter master packing list by region/activity |
| Multi-traveller lists | `extras` body field + separate items per person |
| PDF / WhatsApp export | Format `PackingList` server-side |
| Premium Potli | Unlimited refreshes, medication profiles, kids mode |

---

## Appendix A — Environment variables

| Variable | App | Required | Notes |
|----------|-----|----------|-------|
| `GROQ_API_KEY` | backend | Yes | Existing — used by Potli |
| `DATABASE_URL` | backend | Yes | Existing |
| `UPSTASH_REDIS_URL` / `REDIS_URL` | backend | Yes | Existing — Potli cache |
| `EXPO_PUBLIC_API_URL` | frontend | Yes | Existing — e.g. `http://localhost:3000/api` |

No new environment variables for v1.

---

## Appendix B — Related files in codebase (reference)

| Area | Existing file | Action |
|------|---------------|--------|
| AI trips schema | `apps/backend/src/db/schema.ts` | Extend |
| Groq wrapper | `apps/backend/src/services/groq.ts` | Reuse patterns |
| Redis cache | `apps/backend/src/db/redis.ts` | Reuse `cacheGet` / `cacheSet` |
| Rate limits | `apps/backend/src/middleware/rateLimit.ts` | Add `potliLimiter` |
| Auth | `apps/backend/src/middleware/auth.ts` | Use `optionalAuth` |
| Itinerary UI | `apps/frontend/app/itinerary.tsx` | Modify |
| Trip planner | `apps/frontend/app/trip-preferences.tsx` | Save trip after plan |
| API client | `apps/frontend/lib/api.ts` | No changes |

---

*End of document.*
