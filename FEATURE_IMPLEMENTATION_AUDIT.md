# Aaroh feature implementation audit

DISC-01 · 18 December 2026 · Static audit of HEAD 3e8854f and local working tree

This covers the 20 discovery phases and related product features from the older backlog. It compares frontend routes and callers, shared code, backend routers and services, schema and existing progress evidence. Status describes implementation, with runtime and provider acceptance tracked separately. Local Explore changes and the moved discovery plan were already present during the audit.

## Classification

- **New** means no functional implementation was located for the named capability. Existing catalog, UI primitives and unrelated APIs may still be reusable.
- **Move** means the exact planned change can use an existing screen, action or content as-is. A larger design change appears under Partial.
- **Partial** means functional code exists, with missing flow, integration, coverage or acceptance.
- **Keep** means the specific requested placement or scope is already present in the checkout.

## New features and subfeatures

| Phase | Capability | Scope still required |
|---|---|---|
| D05 | Advanced visual history formats | Historical map overlay, family-tree explorer, monument guessing and architectural spotting. Reuse the current time comparison and animation patterns. |
| D06 | Personal cookbook | Save, group and recover recipes. Existing place wishlist stores place IDs. |
| D08 | Account-synced saved collections | Collection ownership, notes, groups, sync and local import. Retain device wishlist and countrywide save behaviour. |
| D09 | My India Map and themed challenge journeys | Personal map layers over saves, visits, trips and memories. Themed challenge definitions and progress. Existing maps, manual stamps and account badges provide input. |
| D10 | Editable photo collages and postcard export | Templates, cropping, layouts, image export and private anniversary resurfacing. Existing journal, photos, recap and selected PDF feed the experience. |
| D13 | Licensed 3D clothing and personal fitting | Model assets and rendering, consented photo fitting or pose-tracked AR. Existing vector customisation and illustration endpoint are reusable entry and catalogue work. |
| D16 | Editorial publication lifecycle | Scheduled approval, expiry, withdrawal and correction workflow for mixed feed media. Existing ingestion, rights metadata, content review and date rotation provide foundations. |
| D17 | Aaroh Trails | Published themed routes with ordered catalog stops, visitor progress and resume. Reuse maps, route ordering and stamps. |
| D18 | Mood discovery and short outings | Mood preferences, time and radius filters, overlooked places and feasible two-hour or half-day itineraries. Reuse planner, catalog and weather interfaces. |
| D19 | Collaborative boards | Membership, invitations, permissions, voting, notes and trip conversion. Reuse identity and catalog IDs. |
| D07 / D15 | Festival-driven itinerary actions | Exact occurrence and access constraints, actionable alternatives, revision-aware accept/decline and undo for festival proposals. Generic edit/review and seasonal matching already exist. |
| D15 | Proactive feature rotation | Contextual, dismissible suggestions with cooldown, use history and mute. Reuse guide overlay and companion. |

## Placement, consolidation and removal

| Feature | Where it is today | Change |
|---|---|---|
| Search India, States & regions, Map | Dedicated routes and existing Explore links. States and Map are in the All India branch of local Explore. | Keep routes. Place search, region browse and map access consistently in Explore with location context. Broader search and map/list parity are separate improvements. |
| History, Stories, festival calendar, food and recipes | Dedicated list/detail routes, repeated Home links and Explore links. | Make Explore their discovery entry and preserve deep links. Date accuracy, improved story reader and cookbook are separate work. |
| Cinema / India in Motion and place videos | Cinema and video routes, plus state, place and Explore links. | Retire standalone promotion, embed or deep-link existing licensed media from relevant stories and places. Preserve legacy URLs. |
| Route order | Itinerary action and separate showcase shortcut. | Remove showcase duplication. Retain route ordering in Planner. |
| Pocket Phrasebook | Section inside Translate, with a showcase shortcut that targets that section. | Already in the correct host. Retire redundant promotion if needed. Verify live Translate separately. |
| Potli AI | Saved trip packing route and existing trip prep and Companion handoffs. | Keep packing the primary home. Consolidate extra shortcuts as needed. Preserve open/check/custom actions and authenticated data. |
| Trip spending | Tools, Planner and Companion already link to budget. | Promote an active-trip summary and You entry. Ledger durability and trip scoping are separate checks. |
| Weather, offline guides, nearby essentials | Tools and contextual travel links already exist. | Surface the existing destination-aware links at relevant moments. Full native offline is separate. |
| Passport and Safarnama | Existing Passport and journal routes, You library, Explore links and Companion entry. | Increase prominence via stamp and photo previews. Keep both existing engines. |
| Threads and Try-On | Wardrobe serves the try-on alias. Place Hub has a clothing illustration entry. | Existing consolidation can stay. Remove redundant promotion and retain alias. Real fitting is new. |
| Local Knowledge | Explore shortcut opens Place Hub chat. Ask Bharat has a separate route. | Surface existing place questions in context. Keep direct reviewed cultural conversation available. Answer expansion is separate. |
| Credits, showcase, guide selection and diagnostics | Dedicated routes, credits link on Home and media surfaces, showcase still contains feature links. | Move entry prominence to media details/About, contextual introductions and preferences. Keep diagnostics internal. Verify existing direct links after cleanup. |

## Partial implementation by phase

| Phase | Traceable code | Remaining work |
|---|---|---|
| D01 Explore | (tabs)/explore.tsx, lib/explore.ts in the working tree | Already has catalog city selection, Near me, dated ordering, state/month festivals, saved carousel and editorial cover. City branch already includes Ask Bharat and Place Hub. Add timed and contextual ranking, consistent controls, real event eligibility, persistence, diversity, explanations and feedback. |
| D02 Place Hub | destination/[id].tsx, place-view.tsx, place-hub.tsx, services/placeHub.ts on backend | Three working entry surfaces with catalog facts, nearby, food, stories and questions. Unify around stable place identity, visit actions and coherent navigation. |
| D03 Search/regions/maps | search.tsx, states.tsx, state.tsx, map.tsx, routes/search.ts | Existing grouped place, food and festival search and region browsing. Add planned story/trail results, filter and map/list parity, persistent context. |
| D04 Translate | (tabs)/translate.tsx, routes/translation.ts, services/bhashini.ts | Text, capabilities, speech, phrase APIs and bundled phrases exist. Verify configured pairs, microphone/device playback, recovery and real provider acceptance. |
| D05 Visual history | (tabs)/history.tsx, HistoryTimeline.tsx, story.tsx, monument-time.tsx, videos.tsx | Timeline, sourced Taj comparison, stories, speech and media gallery exist. Build unified visual scenes with resume, captions and playable short-form series. |
| D06 Food/listings | food/[id].tsx, listings.tsx, routes/foods.ts, services/osmProvider.ts | Dish and recipe UI, actual listing adapter, results-first UI and directions. Expand verified local coverage and links among dish, venue and trail. Bookings and live rates are separate integrations. |
| D07 Festivals | (tabs)/festivals.tsx, festival/[id].tsx, routes/reminders.ts, services/tripFestivals.ts | Browse, guides, reminder persistence and backend month/state matching during planning. Month suggestions need verified occurrences and actionable itinerary integration. Push delivery remains separate. |
| D08 Saved places | wishlist.tsx, wishlist provider and Explore saves row | Device-local persistence and catalog hydration exist. Add collections, map grouping, richer rediscovery and account import. |
| D09 You/Passport | (tabs)/profile.tsx, passport.tsx, lib/manualPassport.ts, routes/passport.ts | Personal library, local manual stamps, account visits and badges exist. Add prominent map, themed challenges and coordinated personal previews. |
| D10 Safarnama | TravelJournal.tsx, TripAlbum.tsx, journalExport.ts | Notes, photos, trip context, selected PDF print and recap already exist. Extend into collage/postcard creation and useful post-trip prompts. |
| D11 Home | (tabs)/index.tsx, lib/homeAction.ts | Existing adaptive action and five tabs. Extend state-based journeys and remove repeated discovery where replacement is reachable. |
| D12 Ask Bharat | ask-bharat.tsx, routes/askBharat.ts, place-hub.tsx | Reviewed cultural pilot and separate place AI chat. Widen sourced coverage, preserve city context and distinguish reviewed evidence from model answers. |
| D13 Wardrobe | feature/[id].tsx, Wardrobe.tsx, GarmentIllustration.tsx, routes/ai.ts | Interactive silhouettes and external fictional illustration. Expand garment stories and licensed assets. |
| D14 Utilities | budget.tsx, lib/expenses.ts, weather.tsx, rain-plan.tsx, offline.tsx | Ledger arithmetic and entry, real forecast plumbing, rain alternatives and web text packs exist. Verify trip isolation, persistence and failure cases. Extend native and offline scope separately. |
| D15 Planner/Companion | trip-preferences.tsx, itinerary.tsx, trip-companion.tsx, routes/trips.ts, trip planning/editor services | Existing trip generation, editing, route order, preparation and companion journeys. Reuse current team work for festival proposals, proactive guide and combined pre-visit briefing. |
| D16 Editorial | constants/curatedMedia.ts, backend content and ingest folders | Real source metadata, curated assets, review code and daily ordering exist. Add operational validation and publishing workflow. |
| D20 Scanner | routes/ai.ts POST /ai/monument, services/monument.ts, place-view.tsx | Backend accepts consented JPEG, uses optional Groq vision and returns catalog candidates or unknown. No frontend scanner flow located. Wire capture, confirmation and fallback, then verify a real provider and device. Camera-aligned AR is separate. |

D17–D19 have no complete standalone implementation located and appear under New. D01–D16 and D20 have existing code to preserve.

## Older roadmap and operational gaps

| Feature | Classification and evidence |
|---|---|
| Tirtha Yatra | Partial. trip-preferences.tsx and services/pilgrimage.ts offer an Amritsar slice. Broader temple circuits and verified schedules need coverage. |
| Karigar Connect | Backend only. routes/community.ts exposes workshop lookup from reviewed data when configured. User-facing catalog, inquiries and bookings need work. |
| Suraksha Shield | Backend only. routes/community.ts has authenticated intake and nearby reviewed lookup. Moderation operations, UI, alerts and delivery need work. |
| Dharohar Sevak | Backend only. routes/community.ts has reviewed conservation project lookup. Participation, verified partners, payments and reporting need work. |
| Suvidha | Partial. Existing preview and preferences apply to supported journeys. Full accessibility acceptance and verified facility details remain open. |
| UI localisation | Partial foundations. Locale files exist. Complete translated journeys and native-speaker review need evidence. Translation pair support is a separate metric. |
| Auth and saved trips | Implemented paths. Clerk, protected persistence and shared ownership checks exist. Production and device acceptance depends on configured environments. |
| Booking, memberships, payments/refunds, live crowd intelligence | New user capabilities. Listing lookup, travel estimates and roadmap copy are available. Working booking, billing, entitlements or crowd products were not located. |

## Using the audit

For a navigation-only batch, use Placement. For implementation estimates, read the relevant Partial row and its New subfeatures together. Keep the design plan's two independent workstreams, with Explore consuming existing place routes while Place Hub improves its standalone journey. Feature coverage is based on code inspection, with no runtime or provider tests rerun for this documentation task.
