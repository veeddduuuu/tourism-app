# Detailed Technical Specification v1.0: coverage

This maps the "Aaroh Detailed Technical Specification v1.0" (draft for engineering handoff, 30 Oct 2026) to the code on branch `feat/spec-v1`. The codebase audited is `tourism-app-updated.zip` (branch `feat/content-ai-specs`, commit `52986b2`), which is the newest source available. Phase 0 of the spec (codebase audit) is this document; the rest records what was built for phases 1–3 and what is still blocked by the four decision gates.

Status words: **Done** (built and checked), **Prototype** (works, but the spec says it can't be final until a gate is approved), **Blocked** (needs a gate or product decision first), **Existing** (was already in the codebase and still meets the spec).

## Verification

| Check | Result | How to rerun |
|---|---|---|
| Backend unit tests | 67 pass (48 before, +19: Clerk token verification, passport rules, error envelope) | `npm test -w backend` |
| Backend typecheck | clean | `npx tsc --noEmit -p apps/backend` |
| API smoke test against Postgres (PGlite) with migration `0004` applied to a copy of the 567-place catalog and a stand-in Clerk signing key | 45/45 checks: Clerk token accepted and mapped, old HS256 tokens rejected, owner-only trips/phrases/reminders/passport (other users get 404, anonymous 401), passport accept/reject/duplicate/award, reminder upsert/past/time-zone validation, history periods, listings 503, error envelope with request id | throwaway script, not committed |
| Frontend typecheck | clean (also fixed a pre-existing error in `components/ui/collapsible.tsx`) | `npx tsc --noEmit -p apps/frontend` |
| Recipe scaling tests | 12 pass | `npm test -w frontend` |
| Web bundle (Metro) | not completed: the run was stopped for low memory on the build machine | `npx expo export --platform web` |

Nothing here has been run against a real Clerk instance, the live Neon database, Bhashini, or a physical Android/iOS device. Those runs are listed under [Still to verify](#still-to-verify).

## Gap analysis: what the audit found

| # | Finding in the audited code | Spec | Fix |
|---|---|---|---|
| 1 | The app signs in with Clerk and sends Clerk session tokens, but the backend verified a custom HS256 JWT (`JWT_SECRET`). Every signed-in request was treated as anonymous, so trips were never saved to an owner. | §8.1 | **Done.** Backend verifies Clerk RS256 session tokens (JWKS or PEM key) and maps the Clerk user id to an Aaroh `users` row. |
| 2 | A second, custom email/password store (`/auth/register`, `/auth/login`, bcrypt hashes) ran alongside Clerk. | §1.2 (out of scope: parallel auth) | **Done.** Removed. `/auth/register` now creates the user in Clerk; `password_hash` is kept nullable only for old rows. |
| 3 | Trips saved without an owner were readable and editable by anyone holding the id; `POST /trips` and packing lists had no auth at all. | §8.2, §15 (anonymous trip access not approved) | **Done.** All saved-trip routes are owner-only; other users' and ownerless trips answer 404. |
| 4 | Client bundle code held API keys: `EXPO_PUBLIC_GEMINI_API_KEY`, `EXPO_PUBLIC_PEXELS_API_KEY`, and a hard-coded OpenWeatherMap key in `services/weather.ts`. The modules were not imported anywhere. | §3.2, §12.3 | **Done.** Deleted. **The OpenWeatherMap key is still in git history; rotate it.** |
| 5 | Error responses passed Groq/Bhashini messages through (`detail: err.message`), and errors had no stable code or request id. | §6.2, §11.4 | **Done.** One envelope `{ error, code, detail?, requestId }`; provider text is logged with the request id, not returned. |
| 6 | Navigation had Home, Food, Festivals, History, Profile tabs. | §4.1 | **Done.** Home, Explore, AI Plan, Translate, Profile. |
| 7 | No translator screen (backend Bhashini routes existed). | §5.7 | **Done.** Translate tab. |
| 8 | No passport, saved phrases, reminders, curated video or listings APIs. | §6.1, §7.2 | **Done** (migration `0004`), with gate-dependent parts marked below. |
| 9 | Claude-specific copy in the planner UI. | §5.3 | Not present in this codebase; the new AI Plan tab uses provider-neutral wording. |
| 10 | Weather reroute thresholds | §9.3 | **Existing.** Already env-configurable with the proposed defaults (50 %, 40 °C, 15 → 30 km). |

## §4 Mobile structure and design system

| Item | Status | Where |
|---|---|---|
| Five tabs: Home, Explore, AI Plan, Translate, Profile | Done | `app/(tabs)/_layout.tsx`, `components/home/AnimatedTabBar.tsx` (food/festivals/history stay in the tab navigator as Explore pages; Explore stays highlighted on them; back returns to the previous tab) |
| Tokens saffron `#E8581A`, green `#138808`, navy `#1A1F5E`, gold `#C8922A`, cream `#FAF7F2` | Done | `constants/colors.ts` (`BRAND`; primary = saffron, accent = gold, text = cream, navy in the AI/story gradients). Hard-coded old saffron values across screens were switched to the new one. The app keeps its dark surfaces; a light cream background theme was not adopted. |
| Noto Sans + Noto Serif Devanagari | Done | `constants/typography.ts`, `app/_layout.tsx` (Noto Serif Devanagari covers Latin and Devanagari) |
| 8 px grid, 44 px touch targets | Done for new and changed screens | `constants/spacing.ts` (`TOUCH_TARGET`, `TOUCH_TARGET_SUVIDHA`) |
| Suvidha senior mode (1.4× text, 56 px buttons, SOS) | **Not built** | Needs an app-wide text scaling approach; SOS must not ship until destination/trigger/ownership are approved (§15). |
| Performance targets (§4.4) | Not measured | Needs physical devices (Redmi 10 class). |

## §5 Screens

| Screen | Status | Notes |
|---|---|---|
| 5.1 Splash / onboarding | Done | Completion persisted (`lib/prefs.ts`); returning launches open Home; "Explore first" skips sign-in; CTA is screen-reader operable; location/mic permission texts say why (`app.json`). |
| 5.2 Home feed | Existing | Content from backend/catalog. |
| 5.3 AI trip planner | Done | AI Plan tab (`app/(tabs)/ai-plan.tsx`): new plan, continue plan, weather alternatives, chat edit, saved trips. Planner response now includes `saved_trip_id`; signed-out edits explain that sign-in is needed. |
| 5.4 3D clothing try-on | **Blocked — Gate 1** | Existing try-on is a 2D AI image from pollinations.ai (`services/tryOn.ts`). The spec says a static image is not a substitute for 3D and lists React Three Fiber / GLB / MediaPipe / Skia only as candidates. Nothing 3D was added: it needs the device proof of concept first. Also note the pollinations call is AI generation outside the Groq scope (§1.2); it needs a keep/remove decision. |
| 5.5 History timeline | Done | All / Ancient / Medieval / Modern (`GET /history?period=`; Modern = colonial + post-1947), pagination, links to places, no fabricated entries. |
| 5.6 Food & recipes | Done | State + veg/non-veg filters; recipe multiplier ×½–×3 with fraction parsing (`utils/recipeScale.ts`, tested); step-by-step; nutrition/video only when present (YouTube links open in the browser). Recipes have no servings count, so none is invented. Ingredients and steps used to render as "[object Object]"; fixed. The API filters one category at a time, so "Veg" shows dishes tagged `veg` only (not `vegan`/`sweet`). |
| 5.7 Translator | Done, voice partial | Language pickers, swap, Bhashini text translation, speech output, saved phrases (owner-only API), offline Hindi quick phrases. Voice input works where WAV 16 kHz can be recorded (iOS); Android/web show "not supported yet" because Bhashini needs WAV and there is no server-side transcoding. Transliteration is not offered for live translations and there is no source-language auto-detect: both need Bhashini capabilities confirmed first (§10). Quick phrases carry their own transliteration. Voice uses expo-av, which is deprecated in SDK 54 and removed in SDK 55 (move to expo-audio when upgrading). |
| 5.8 Festivals calendar | Done | Month selector, festival detail, reminders saved server-side (presets: 1 week before / on the 1st of the month, device time zone), deep link into the planner with dates pre-filled in the festival month. Festivals only have a month in the data, so dates are shown as "During {month}". Reminders are stored; **no notification is sent** until a provider is chosen (§15) — the app says so. |
| 5.9 Place detail & AR | Prototype — Gate 2 | Place view (`app/place-view.tsx`): GPS distance and compass arrow to the place, worded as location context, never as recognition. No camera overlay (expo-camera not added) and no monument recognition until Gate 2 picks a method. |
| 5.10 Cultural Passport | Prototype — Gate 3 | GPS check-in verified server-side, badges awarded only by the server, weekly challenge, visit history, policy shown to the user. All numbers are provisional env defaults (below). |
| 5.11 AI place videos | Done (no content yet) | Player, playlist, fullscreen, failure → retry/next, no autoplay. Only `approved` rows of `curated_videos` are served; the table starts empty, so the screen shows its empty state until videos are curated and hosted. expo-video 3 cannot attach a separate captions file, so `captions_url` is only listed; real captions need HLS with embedded subtitles or a custom overlay. |
| 5.12 Hotels & restaurants | Prototype — Gate 4 | Screen, filters, freshness/stale labels, attribution and booking hand-off are built against a provider adapter (`services/listings.ts`). No provider ships, so the API answers 503 `provider_not_configured` and the app shows "coming soon", never placeholder listings. |

## §6 API

| Item | Status | Where |
|---|---|---|
| Places, cities, foods, festivals, history, search, AI planner/history/editor/reroute/story, translation | Existing | `apps/backend/src/routes/*` |
| `GET /history?period=` | Done | `routes/history.ts` |
| Passport: `GET /passport`, `GET /passport/visits`, `POST /passport/visits` | Done | `routes/passport.ts`, `services/passport.ts` |
| Saved phrases: `GET/POST /translation/phrases`, `DELETE /translation/phrases/:id` | Done | `routes/translation.ts` |
| Festival reminders: `GET/POST /reminders`, `PATCH/DELETE /reminders/:id` | Done | `routes/reminders.ts` |
| Curated videos: `GET /videos`, `GET /videos/:id` | Done | `routes/videos.ts` |
| Listings: `GET /listings/hotels`, `GET /listings/restaurants` | Done (adapter, no provider) | `routes/listings.ts` |
| `GET /trips/:id`, `GET /trips/:id/packing-list` (the app already called these; they 404'd) | Done | `routes/trips.ts` |
| Clothing assets API | Blocked — Gate 1 | |
| Error envelope, request ids, no provider payloads | Done | `middleware/requestContext.ts`, `middleware/errorHandler.ts` |
| Zod validation of params, query and body on new routes | Done | |
| Pagination on lists | Done on new list routes | |

## §7 Data model (migration `0004_spec_v1_user_data.sql`)

Additive only; no existing data is dropped.

| Table / change | Notes |
|---|---|
| `users.clerk_user_id` (unique), `users.updated_at`; `email` and `password_hash` nullable | Identity mapping. On first sign-in a row is created; an old email/password row with the same **verified** Clerk email is claimed so its trips follow the user. |
| `saved_phrases` | owner, languages, text, translation, transliteration |
| `festival_reminders` | owner, festival, `remind_at` (UTC) + IANA `timezone`, `delivery_state`; one per user per festival |
| `curated_videos` | place/state link, hosted media URL, thumbnail, captions, duration, language, credit, license, `moderation_state` |
| `passport_visits` | owner, place, method, status, reject reason, **distance and accuracy only — raw coordinates are not stored** (retention policy is open) |
| `user_badges` | owner, badge id, rule version, award time; unique per user and badge |
| Provider listing cache | Redis (`listings:v1:*`) with `fetchedAt`, not a table, until a provider exists |

## §8 Auth and security

| Item | Status | Where |
|---|---|---|
| Backend verifies Clerk tokens | Done | `services/clerkAuth.ts`: RS256 only, key from `CLERK_JWT_KEY` / `CLERK_JWKS_URL` / `CLERK_SECRET_KEY` / publishable key; JWKS cached 1 h with rate-limited refresh on unknown `kid`; `exp`/`nbf` with 5 s skew; pending sessions rejected; optional `azp` allow-list (`CLERK_AUTHORIZED_PARTIES`). |
| Missing keys | Done | Signed-in routes answer 503 `auth_not_configured`; public catalog routes keep working. |
| Ownership on trips, phrases, reminders, passport | Done | Other users' ids answer 404. |
| Secrets server-side only | Done | See finding 4. `EXPO_PUBLIC_*` now holds only the API URL and the Clerk publishable key. |
| Permissions only when a feature needs them, with a reason | Done for location (check-in, place view, near-me) and microphone (translator) | |
| No GPS-as-recognition | Done | Place view and check-in copy. |
| Weather never rewrites an itinerary silently | Existing | Reroute only proposes; the user chooses. |

`POST /auth/register` creates Clerk users server-side with the email marked verified, so sign-up skips Clerk's email-code step (that was the app's existing flow). Before release, decide whether to keep it or switch to Clerk's own sign-up with email verification.

## §9 AI features

| Feature | Status |
|---|---|
| 9.1 Grounded trip planner | Existing (specs 01–04 work; measured 90–100 % catalog stops). Now saved to the signed-in owner and returns `saved_trip_id`. |
| 9.2 Catalog-grounded stories | Existing; `[metric] story grounded=… evidence=…` log line added for fallback frequency (§11.4). |
| 9.3 Weather reroute | Existing; saved-trip reroutes now require the owner. |
| 9.4 Conversational trip editor | Existing; now owner-only. |
| Other AI in the codebase | Place chat ("Sthanik Gyaan"), packing list (Potli) and the try-on image are AI features beyond the four in scope (§1.2). They were left in place; product needs to decide whether they stay. |

## §11 Quality

- Buttons: white text on brand saffron is ~3.6:1, below AA. New screens use `COLORS.primaryStrong` (`#C2410C`, ~5.2:1) or dark text on saffron; older screens still use white on saffron and should follow.
- `PressableScale` now skips its scale animation when the OS "reduce motion" setting is on.
- Access logs mask `lat`/`lng` query values.

- Every new screen has loading, empty, error/retry states; provider failures say so instead of showing fake success.
- New touchables carry roles and labels; targets are ≥ 44 px; font scaling is not disabled; the tab bar grows with large text instead of clipping.
- Observability: request id on every log line and error, route latency in the access log, story grounding metric, planner grounding ratio (existing), listing provider failures logged with the request id.

## Decision gates (§14) and open questions (§15)

| Gate / question | What is built | What is needed to finish |
|---|---|---|
| Gate 1 — 3D try-on stack | Nothing new | Device proof of concept (GLB load < 4 s Wi-Fi / 6 s 4G, 30 FPS pose overlay), library choice, fallback. |
| Gate 2 — monument recognition | GPS place view only | Method (GPS / image / hybrid), confidence threshold, privacy and retention, 10-monument test set, camera overlay. |
| Gate 3 — passport verification | GPS check-in, provisional rules `v0-provisional`: radius `PASSPORT_RADIUS_M=300`, accuracy `PASSPORT_MAX_ACCURACY_M=100`, repeat window `PASSPORT_REPEAT_WINDOW_H=24`; badges First Step (1 place), Explorer (5), Heritage Keeper (3 forts/museums/heritage), Temple Trail (3 temples), State Hopper (3 states); weekly challenge "2 different places", weeks start Monday 00:00 IST | Approve or change the numbers and badges, QR or not, anti-spoofing stance, evidence retention and consent text. Every award stores its rule version, so a policy change can be audited. |
| Gate 4 — listings provider | Adapter, cache, freshness, attribution, UI | Pick provider(s), confirm rights/quotas/fields, implement `ListingProvider` and call `registerListingProvider`. |
| Notification provider | Reminders stored with time zone; API reports `delivery: "not_configured"` | Choose a provider (e.g. Expo push), then a sender job that reads due `festival_reminders`. |
| Suvidha SOS | Not built | Destination, trigger, cancel flow, operational owner. |
| AI numeric thresholds | Env-configurable | Sign-off on defaults. |
| Story evidence minimum | `STORY_MIN_EVIDENCE=2` (existing) | Sign-off. |

## Rollout

1. Set `CLERK_SECRET_KEY` (or `CLERK_JWT_KEY`) on the backend; keep `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` on the app. Optionally set `CLERK_AUTHORIZED_PARTIES` to the app/web origins.
2. Apply migration `0004` (`npm run db:push -w backend`, or `drizzle-kit migrate`). It only adds columns/tables and relaxes two NOT NULLs.
3. Remove `JWT_SECRET` from the environment; it is no longer read.
4. Rotate the OpenWeatherMap key that was committed in `apps/frontend/services/weather.ts` history.
5. Rebuild the app (new fonts and the `expo-av` microphone permission need a fresh native build).

## Known gaps

- Signing in from a deep screen (festival, passport) returns to Home, not to that screen (`continueAfterAuth` only knows `onboarding`).
- Two near-identical `StatusMessage` components (`components/festivals`, `components/translate`) could merge into `components/common`.
- Suvidha mode (above).
- The unused Playfair Display / Plus Jakarta Sans font packages are still in `package.json`.

## Still to verify

- Sign-in end to end with a real Clerk instance (token verification, first-sign-in user mapping, legacy row claim).
- Migration `0004` on the live Neon database.
- Bhashini text and speech translation with real credentials; which language pairs fail.
- On devices: translator voice (iOS), place view compass, passport check-in accuracy, video playback, large-text layouts, screen reader pass.
- Performance targets in §4.4.
