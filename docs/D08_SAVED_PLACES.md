# D08 · Saved places

Open **You → Saved places** or `/wishlist`. Save from a destination with **Save on this device**. The device collection is shared by people using that installation. It retains the existing ordered `aaroh.wishlist.v1` IDs and 40-place cap. The existing SecureStore and browser adapter remains authoritative for membership.

- Search by place, note, category, city, state, trip, theme or date. Choose City, Trip or Theme and switch between newest first and alphabetical order. **Notes & move** assigns a trip collection, theme, private note and optional intended visit date. Clear a field to return to default grouping. A trip collection is a personal label.
- **Show map** uses the same results as the list. Select a state to zoom or a marker to open details. The list also includes saves without coordinates. **Plan a trip** opens the existing preferences route with the catalog state and optional city. The planner owns stop imports, dates, order and creation.
- **Mark visited** is a personal flag. It grants no Passport credit. **Undo removal** restores the most recent removed entry in this view before sync or leaving the collection.
- **Near me** requests one foreground location fix. A fresh fix can surface places within 10 km. No location is persisted. Other reasons use Indian dates, the next seven days including today, Friday through Sunday groups of at least two eligible saves in one city and matching future destinations among the 50 most recent account trips. Dismiss a suggestion to hide it until **Allow suggestions**. Dismissal retains the save.
- The app caches the latest successful catalog response per collection. A successful lookup omitting an ID marks it unavailable. A network failure keeps cached details and manual edits available. Bundled credited photos can identify some older saves before the first successful lookup. Offline web use requires the app shell to load.

## Private account contract

Sign in, open the account collection and choose **Sync account**. Only after checking that copy can you explicitly import device saves, including notes. Import is by catalog ID. Existing account entries win. A union larger than 40 is rejected without truncation. Account edits stay pending on this installation until the next manual sync. Signing out unmounts the account view. Browser storage and AsyncStorage are scoped by Clerk ID, separate from the device list. They are local caches, accessible to someone with storage access. No account entries flow back to device hearts.

The isolated Express router in `apps/backend/src/routes/wishlist.ts` requires the existing auth middleware. Integration owns registration at `/api/wishlist` and provisioning PostgreSQL table `wishlist_collections` with `user_id` UUID primary key referencing users.id on delete cascade, `revision` positive integer and `entries` JSONB array, all non-null. Neither change is included here. Until enabled, account sync reports unavailability and device saves remain usable.

GET returns the session's Clerk owner ID, revision and entries. Revision zero denotes the empty initial state. POST accepts the same shape. The authenticated internal user ID selects the row. The supplied owner guards against session changes. Entries contain ID, personal note, trip and theme labels, visit date, self-reported and dismissed flags, edit timestamp and import provenance. No photos, location fixes or catalog data are uploaded. A conditional write increments the revision. On HTTP 409 the client reads again. Matching contents acknowledge a lost response. Divergent copies require explicit whole-collection selection before replacing either copy.

## Verification

Run these from the indicated workspace after the shared package build. The root test lists are explicit and unchanged.

- In apps/frontend run `node -r ts-node/register/transpile-only --test lib/wishlist/collection.test.ts`.
- In apps/backend run `node -r ts-node/register/transpile-only --test src/routes/wishlist.test.ts`. This exercises Express, validation and generated SQL with isolated identity and database test doubles.
- With a catalog available, save two places in one city. Reload with the catalog disconnected, edit notes and a visit date, dismiss the suggestion, reopen and check that the save remains. Retry with one record withdrawn. Remove it and undo.
- After integration, verify with two signed-in accounts and two sessions for one account. Retry an interrupted import, make competing edits, check both conflict choices, then sign out and switch users. Verify device-only, offline and permission-denied flows on Android. Cross-screen links and itinerary mutation remain separate integration tasks.

Rollback can restore the prior wishlist screen and disable the router while retaining both storage formats.

For a repeatable disconnected web check, serve the Expo web export with route fallback. Run `node apps/frontend/scripts/wishlist-acceptance.mjs` from the root. It uses the existing browser script conventions for DEMO_WEB_URL, PLAYWRIGHT_MODULE_PATH, CHROMIUM_PATH and optional BROWSER_EVIDENCE_DIR. It exercises a legacy curated ID, denied location, Suvidha, filtering, dismissal, reload, undo and a persisted record withdrawn from the catalog.
