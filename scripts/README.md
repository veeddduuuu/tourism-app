# Scripts Index

All scripts are kept in place so existing relative paths and `package.json` commands continue to work.

## Demo & Runtime
- `start-demo.mjs` — Start local demo environment (`npm run demo:start`)
- `demo-smoke.mjs` — Smoke test the demo setup (`npm run demo:smoke`)
- `demo-rehearsal.mjs` — End-to-end demo rehearsal script

## Browser & Acceptance Checks
- `browser-acceptance.mjs` — Core browser acceptance run (`npm run test:browser`)
- `browser-trip-review.mjs` — Browser trip review flow
- `ask-bharat-browser.mjs` — Ask Bharat browser flow
- `account-help-acceptance.mjs`, `core-account-acceptance.mjs`, `clerk-session-acceptance.mjs` — Auth & account flows
- `app-shell-acceptance.mjs`, `intro-acceptance.mjs`, `feature-guide-acceptance.mjs`, `ui-redesign-acceptance.mjs` — Shell & onboarding flows
- `budget-acceptance.mjs`, `itinerary-acceptance.mjs`, `planner-setup-acceptance.mjs`, `route-order-acceptance.mjs`, `trip-companion-acceptance.mjs`, `packing-recovery-acceptance.mjs` — Trip planner & active travel flows
- `collection-acceptance.mjs`, `culture-acceptance.mjs`, `discovery-acceptance.mjs`, `food-acceptance.mjs`, `history-media-acceptance.mjs`, `map-acceptance.mjs`, `place-acceptance.mjs`, `tour-acceptance.mjs`, `utility-acceptance.mjs` — Discovery & content flows
- `d01-explore-acceptance.mjs`, `d03-acceptance.mjs`, `stage4-acceptance.mjs` — Sprint-specific acceptance checks
- `phrasebook-acceptance.mjs`, `saved-phrase-acceptance.mjs`, `reminder-acceptance.mjs`, `weather-storage-acceptance.mjs` — Utilities & storage flows
- `core-journey-accessibility.mjs`, `generated-trip-accessibility.mjs` — Accessibility checks

## Database / Storage Preflight
- `account-schema-preflight.mjs` — Verify account schema state
- `ensure-phrase-storage.mjs` — Ensure phrase storage table exists
- `ensure-reminder-storage.mjs` — Ensure reminder storage table exists

## Inventory & Coverage
- `frontend-route-coverage.mjs` — Check frontend route coverage
- `ui-inventory.mjs` — Inventory UI components/screens

## Offline QA Suite (`qa/`)
- `qa/run-offline-tests.mjs` — Run offline QA tests
- `qa/architecture-regression.test.ts` — Architecture regression assertions
- `qa/domain-functional.test.ts` — Domain functional tests
- `qa/register-loader.mjs`, `qa/ts-loader.mjs` — Node TypeScript loader helpers

## Shared Helpers & Fixtures
- `lib/browser-test-account.mjs` — Shared browser test account helper
- `lib/ensure-table-storage.mjs` — Shared DB table helper
- `fixtures/jaipur-trip-2026-11-05.json` — Sample trip fixture

## Frontend Scripts (`apps/frontend/scripts/`)
- `generate-india-map.js` — India map asset generator
- `wishlist-acceptance.mjs` — Wishlist acceptance check
