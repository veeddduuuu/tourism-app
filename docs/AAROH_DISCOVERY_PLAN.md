# Aaroh discovery redesign · Product specification and implementation plan

DISC-00 · 18 December 2026 · Planning complete · Implementation pending

**Outcome** A Pune resident can find something worthwhile today, a visitor can understand a place and plan around a festival, and a returning traveller can turn the trip into a memory. Each journey must work from a visible entry point without knowing an internal feature name.

## Parallel delivery

Start **D01 Explore** and **D02 Place Hub** simultaneously from the same recorded baseline. Assign one owner and isolated checkout per phase. Either can ship first. The rows below are recommended scheduling pairs. Every phase has a direct entry, real baseline input and independent acceptance test. No row requires the preceding row. Pick another available phase if a provider, asset or active owner blocks work.

| Priority | Lane A | Lane B |
|---|---|---|
| P0 | D01 Explore feed | D02 Place Hub |
| P0 | D03 Search, regions and map | D04 Translate |
| P1 | D05 Visual history | D06 Food and nearby listings |
| P1 | D07 Calendar and festival planning | D08 Saved collections |
| P1 | D09 You and Passport | D10 Safarnama |
| P1 | D11 Adaptive Home and navigation | D12 Ask Bharat and local knowledge |
| P1 | D13 Threads and try-on | D14 Spending, tools and preparation |
| P1 | D15 Companion and planner handoffs | D16 Seasonal editorial publishing |
| P2 | D17 Trails | D18 Mood and short outings |
| P3 | D19 Shared boards | D20 Monument scanner |

### Independence and ownership rules

- Read root AGENTS.md, apps/frontend/AGENTS.md and the exact Expo SDK 54 documentation before frontend coding. Reconcile [UX02](AAROH_UI_IMPLEMENTATION.md), current progress, Git status and active allocations. Several discovery files were dirty during planning. Check the committed baseline for helpers before importing them. Preserve pending work and coordinate adoption with its owner.
- D01 alone edits Explore. D02 owns destination details, place viewer and Place Hub. D11 owns Home, shared tab chrome and showcase navigation. D15 belongs to the existing Trip Planner and Trip Companion team, including itinerary mutation, trip chat, guide placement and route order. Agree handoffs with them before editing shared files. D14 owns budget and Tools, D07 owns festival and reminder screens. Other phases own only their named screens and isolated domain modules. D09 and D10 must use separate Passport and journal modules. D13 alone owns the shared feature dispatcher. D10 uses the existing TravelJournal entry.
- For new experiences, start inside the named existing host or an isolated route using current Expo routing. D16 uses a separate editorial validator, D17 a trails route, D18 an outings route, D19 a boards route and D20 a scanner route. Supply a direct link and accessible standalone result. Reserve shared route registration, provider changes, dependencies, migrations and shared package exports for one agreed integrator at a time. Never require another phase's unmerged code, copied business logic or temporary sample API.
- Each owner tests against existing production contracts or their own complete vertical slice. Missing optional data removes only that enhancement. Each cross-screen handoff is a separate task named LINK-Dxx-Dyy. The receiving surface owner adds the entry after both ends exist, verifies both directions and logs its commit. Keep existing routes operational until replacements pass. Track link completion separately from standalone acceptance. Product completion requires both.
- Each numbered phase is independently assignable. Split substantial screens or separately releasable actions into suffix tasks such as D05a reader and D05b comparison. Commit, verify and report each task independently. A blocked subtask stays open even when other parts ship.

## Experience contract

Retain Home, Explore, Trips, Tools, You. Home answers what needs attention today. Explore supports discovery. Trips owns planning and active travel. Tools provides direct utility access. You holds personal history and preferences. Preserve deep links, browser back, scroll position, city, filters and accessibility settings across detail visits.

Use a warm ivory or sandstone canvas, forest green actions, terracotta accents, editorial serif headings and readable sans body text. Use existing tokens, licensed regional photography, illustrations, route lines, textile motifs and stamps. Alternate full-width scenes, paired tiles, horizontal carousels and compact questions. Avoid a grid of identical menu cards. Keep one primary action per scene. Provide captions, attribution, large text, accessible controls, screen reader order, keyboard navigation, reduced motion and static alternatives. Respect Suvidha. Use progressive images and tap-to-play video on limited connections.

### Phone layout at 390 px

| Reading order | Explore | Place Hub | You |
|---|---|---|---|
| Header | City selector, saved heart, profile | Back, place name, save | Name, settings |
| First viewport | Search India, For you / Nearby / Weekend / India, one actionable photograph and start of next item | Hero, city, directions, save, add to trip | My India Map, real totals, recent passport stamps |
| Next | Food / History / Events / More, nearby row with Map, local question | Overview / Stories / Nearby / Tips, visit facts and sources | Safarnama collage and saved boards |
| Deeper | Ranked scenes, calendar, saves, trails and memories | Food, stays, stories, clothing, Ask Bharat | Cookbook, ledger, preferences, downloads |

At 320–412 px allow horizontal filter scrolling with visible continuation. On wide screens pair the feed with map or detail, preserving context. Give every swipe or drag interaction buttons. Keep Map, Ask Bharat and States reachable after city selection. More opens a searchable directory with all supported discovery categories. Direct access remains available even when ranking omits a category.

### Data and handoff contracts

| Boundary | Minimum information and behaviour |
|---|---|
| Feed candidate | Stable kind and source ID, title, destination link, geographic scope, optional media and credit, source, validity window, explanation, available actions. D01 adapts existing responses locally. |
| Place | Preserve /destination/[id], /place-view and /place-hub with existing city, place, destination, date and tab parameters. Prefer catalog IDs. Resolve ambiguous names explicitly. Preserve chat and wear links. |
| Context | Manual city overrides optional GPS. Distinguish city, state and India scope. Use destination-local dates and explicit trip range. Carry original route and selection on return. |
| Calendar proposal | Event ID, verified occurrence and source, locality, start/end, affected stop IDs, access evidence, traveller choice, trip revision and before/after preview. D07 produces advice. D15 validates and applies accepted changes once, detects stale revisions and supports undo. |
| Personal records | Stable IDs, owner or device scope, timestamps, visibility, sync state and provenance. Preserve legacy wishlist IDs, manual stamps, photos and notes. Explicit account import, deduplication, conflict recovery and sign-out isolation. No private memory in public feeds. |
| Provider content | Source, freshness, coverage and availability. Unknown facts remain unknown. Distinguish catalog, AI, reviewed editorial, personal and verified visit records. No fabricated residents, prices, hours, dates, access claims, bookings or generated travel evidence. |

## Phase sheets

Each phase below specifies its entry, deliverables and independent proof. Existing routes refer to apps/frontend/app. New routes are proposals. Ship only verified capabilities.

### D01 · Personalised Explore feed

**Entry** Explore → For you. Own (tabs)/explore.tsx and feed modules. Reuse catalog queries, current location selection, daily rotation, wishlist and existing links.

- Build four views. For you mixes interests and context. Nearby uses distance and a map switch. Weekend uses explicit local dates and travel radius. India supports states, regions and unexpected discoveries. Offer Today, date range and Saved filters, recent city, Near me, All India and permission recovery.
- Support twelve card formats with distinct actions. Daily discovery opens a place. Happening nearby opens an occurrence. Then and now opens comparison. India in 60 seconds opens captioned video. Local knowledge reveals a tip. Taste opens a dish. Ask Bharat starts a question. From your saves reopens a place. Weekend escape opens an outing. Threads opens a garment. Passport opens a challenge. Travel memories opens a private entry.
- Apply eligibility before ranking. Suppress expired, unavailable, dismissed and duplicate items. Scope labels prevent statewide content masquerading as city events. Start with location 25%, time/season 20%, interests 15%, saves/interactions 15%, trip context 10%, freshness 10%, unexpected discovery 5%. Normalise available signals, use stable daily tie-breaking, paginate without repeats and refresh intentionally. Keep the same daily selection on return.
- Morning favours breakfast and walks, afternoon indoor culture and food, evening markets and suitable activities, Friday weekend escapes. Adapt to festivals, rain, preparation, active travel and post-trip reflection. Rotate editorial content on quiet days. Avoid three successive cards of one kind when variety exists. Include discovery outside familiar interests. Explain each suggestion. Support Save, Show less, Already visited, undo and preference reset. A self-report earns only manual status.
- **Prove** Choose Pune, deny GPS, change city, restore India, return from detail and reload. Verify date rollover, sparse sources, expired events, stable order, feedback persistence, mixed formats and retained navigation. Test using existing catalog cards before wiring later formats.

### D02 · Unified Place Hub

**Entry** Existing destination → Explore around this place, or direct Place Hub. Consolidate destination facts, immersive place viewer and Hub into one coherent journey. Keep specialised viewing and existing callers.

- Provide directions, save, add to trip, visit duration, hours, tickets, access notes and provenance. Overview, Stories, Nearby and Tips expose history, events, local customs, regional clothing, food, restaurants, overnight stays, maps, nearby stops, downloads, questions and passport actions. Use existing chat and wear tabs.
- **Prove** Open from catalog, itinerary and direct link. Select a nearby stop and return. Verify correct place identity, missing hours, ambiguous names, offline recovery and no duplicate save or trip action.

### D03 · Search, states, regions and map

**Entry** /search, /states, /state and /map. Group real results for places, regions, dishes, festivals, stories and available trails. Include city suggestions, recent searches with clearing, state and date filters, map/list parity, marker selection and accessible list fallback. Separate changing the discovery city from opening a result. Preserve pagination and manual city selection beyond GPS coverage.

**Prove** Search across categories, switch state, clear search, handle no matches, missing coordinates and location refusal. Verify map selection opens the right detail and back restores filters.

### D04 · Translate and Pocket Phrasebook

**Entry** Tools → Translate. Audit Bhashini pair discovery, text, microphone permission, speech input, swap, playback and retry. Keep bundled offline phrases inside Translate with regional shortcuts. Preserve typed text across provider errors. Distinguish device voice support from translation coverage.

**Prove** Verify a real supported pair end to end, unsupported pair, denied mic, absent voice and offline phrase lookup. Record provider or device blockers separately. Never mark voice or translation complete on a phrasebook test alone.

### D05 · A Journey Through Time

**Entry** /history, /history/[id], /story, /monument-time and /videos. Combine state stories, period browsing, historical information, place videos, trivia and attributed quotes into one visual reader. Keep era filters and accessible text transcripts.

- Build five to seven scenes when supported by material. Beginnings, people, turning point, transformation, then/now, surviving details and related discoveries. Include progress, resume, regional narration, captions, source drawer and contextual questions. Preserve shorter truthful stories.
- Expand the Taj comparison with labelled archival and contemporary images, historical map overlays, swipeable timeline, family trees, guess-the-monument quiz, explained trivia, architectural spotting, related films and literature, daily local history and captioned short stories. Identify reconstructions clearly.
- **Prove** Complete a sourced story with touch and keyboard, compare images without dragging, resume and open its place. Verify missing media, captions, sources and geographic relevance. Retain cinema deep links while retiring India in Motion promotion.

### D06 · Food, recipes, stays and nearby essentials

**Entry** /food, /food/[id] and /listings. Keep search, state and diet filters. Show dish origin, regional variants, ingredients, steps, available nutrition and timing, where to try it, related food trail and a personal cookbook with remove/restore. Distinguish dish-only records.

Replace the basic location form with a city-aware list/map of restaurants and stays. Offer manual location, distance, cuisine, price, amenities and opening filters only where data supports them. Show attribution, freshness, directions, overnight relevance and nearby essential services. Preserve provider limitations.

**Prove** Open a recipe, save and reload it, compare nearby results, change city, handle denied GPS and absent prices or listings. Verify no implied reservation or live availability.

### D07 · Festival calendar and travel impact

**Entry** /festivals → festival details → plan around this date or reminders. Provide month, agenda, city, state and trip-date views. Show significance, traditions, regional food, etiquette, venues, confirmed access changes, sources and freshness. Preserve signed-in reminder management and distinguish saved reminders from delivered notifications.

Compute overlap with existing trip dates and stops or a manually entered visit window. Offer Include celebration, Avoid affected areas and Keep current plan with explained alternatives. Return a preview through the calendar contract. Unconfirmed lunar dates, conflicting sources and statewide events require explicit uncertainty. Never infer a closure from a celebration.

**Prove** Test boundary dates, multi-day overlap, an unrelated city, conflicting dates, no events and all three previews. Verify reminders independently. LINK-D07-D15 covers generation, edit, decline, retry and undo on a real trip.

### D08 · Saved places and rediscovery

**Entry** /wishlist. Upgrade the existing device list into visual collections grouped by city, trip or theme. Add map, notes, search, sort, visited status, move, remove, undo and trip creation handoff. Implement optional account sync with explicit local import and conflict handling. Supply reasoned resurfacing for proximity, relevant dates, weekend groups and upcoming trips.

**Prove** Load old IDs, handle a removed catalog record, reload offline, retry import without duplicates and isolate accounts. Verify a saved place can be rediscovered and dismissed without deleting it.

### D09 · You, My India Map and Cultural Passport

**Entry** You → /passport. Move account settings behind the profile control. Surface travel totals, stamp album, recent journal photos, collections, cookbook, ledger, preferences and downloads. My India Map layers visited states, explored places, future trips, saves, routes, food and stamps. State selection opens memories and discovery. Supply a list equivalent.

Add Taste of Maharashtra, Heritage explorer, Threads of India, Festival traveller, Architectural eye and Around my city challenges. Show criteria, progress and next eligible action. Separate learning, manual visits and verified account badges. Keep check-ins from place and trip map.

**Prove** Compare empty and returning profiles, reconcile totals, repeat a check-in, inspect a state and verify manual stamps cannot unlock verified rewards.

### D10 · Safarnama studio

**Entry** /feature/safarnama → existing TravelJournal. Preserve dated notes, stop links, photos, sharing and web print. Add selectable photos, crop and reorder, editable collage templates, postcards, captions, ticket and stamp motifs, regional art, route map, day-by-day scrapbook, favourite meals and places, trip recap, shareable image and printable PDF. Offer post-trip creation and private anniversary memories with opt-out.

**Prove** Reopen legacy entries, generate from one and several photos, edit and export, inspect image and PDF, cancel sharing, handle unavailable images and verify originals survive. Keep private media local unless explicitly shared.

### D11 · Adaptive Home and navigation cleanup

**Entry** Home and persistent tabs. Use existing trip state and links. No trip shows city, one discovery, start trip, recent searches, continue, collections and rotating feature introduction. Upcoming shows countdown, preparation, packing, events, budget and destination story. Active shows next stop, weather, spending, companion, nearby essentials and quick journal. Completed shows collage, ledger review, stamps and journal completion.

Keep the five tabs. Replace repeated discovery grids and primary showcase promotion with contextual introductions. Move credits to media details and About. Keep diagnostics internal. Remove standalone India in Motion promotion once content is reachable. Preserve old links and existing onboarding.

**Prove** Verify guest, draft, upcoming, active and completed states with existing trip records. Confirm exactly one main action, all supported utilities remain reachable and old links recover.

### D12 · Ask Bharat and Sthanik Gyaan

**Entry** /ask-bharat and existing place chat service. Expand reviewed regional questions beyond current coverage. Provide source links, follow-ups, suggested questions, local customs, food, historical context and actionable tips. Maintain the dedicated conversation. Route place-specific AI questions with city, place and date. Distinguish reviewed answers, model explanations, conflicts and unsupported questions.

**Prove** Verify known Teej and Kalbelia cases, one newly reviewed locality, conflicting evidence, unknowns, city changes and timeout retry. Integrate contextual prompts into Hub, stories and feed through their owners.

### D13 · Threads of India

**Entry** /feature/wardrobe and existing try-on alias. Lead with a textile story, state, occasion, craft and regional garment collection. Retain colour, pattern and size previews. Place optional Try-On inside the collection. Distinguish educational illustration, licensed rotatable 3D garment preview with fabric controls and consent-based personal photo fitting. Provide removal and retention controls for personal media.

**Prove** Follow a Banarasi textile story into the garment experience, change options, open legacy links and handle unsupported devices. Verify licensed models and genuine personal results separately before enabling those capabilities.

### D14 · Tools, spending and travel preparation

**Entry** Tools → Trip spending, Weather, Offline regions or Nearby essentials. Give the ledger prominent budget, spent, remaining, category breakdown, dated expense entry, edit, delete, recovery and per-trip history. Preserve INR accuracy, existing records and guest boundaries. Keep seven-day forecast with timestamps, rain alternatives, regional guide download and removal, destination shortcuts and essential services. State exact offline coverage.

**Prove** Reconcile totals after edits, reload, switch trips and retry failed saves. Check unavailable forecast, offline snapshot reading and removal. LINK-D14-D15 surfaces spending and rain alternatives in active travel.

### D15 · Planner and Companion integration

**Entry** Trips → existing planner or active companion. Existing team owns implementation. Reuse their redesign, saved trips, preferences, itinerary, chat, budget and tracking. Route ordering lives in Planner. Potli lives in preparation and packing, using trip, cultural and available forecast context. Apply accepted festival constraints during generation and edits. Preserve stop order, travel feasibility, budget, conflict preview and undo.

Use one right-corner guide with guide selection in preferences. Route cultural questions to Ask Bharat and trip changes to planning. Rotate relevant tips, feature previews and release updates. Examples include Taj comparison, Banarasi clothing, Pune outings, clustered saves, packing and post-trip collage. Start with one unsolicited tip per session, a 24-hour cooldown and dismissal history. Suppress during forms and navigation, retire used introductions and offer mute. Add a before-you-go briefing with up to three phrases, two customs, a story, dish, photo suggestion and practical tip.

**Prove** Use current trip data to verify handoffs, muted and dismissed tips, packing persistence, ledger access and route editing. Test duplicate acceptance, concurrent revision conflict and undo. Pending provider-specific links remain tracked independently.

### D16 · Daily discovery and editorial publishing

**Entry** Existing catalog and asset credits → isolated editorial validation and publication workflow. Maintain location, state, season, date validity, language, citations, review date, rights, alt text and fallback for each story, quote, question, tip, short video and cover. Schedule daily rotation and quiet-day evergreen content. Support corrections, expiry and withdrawal. Preserve cinema material for related stories.

**Prove** Validate a real Pune or Maharashtra content set and a second region. Reject missing rights and expired event promotion. Demonstrate deterministic rotation, withdrawal and geographic fallback without changing a screen.

### D17 · Aaroh Trails

**Entry** Proposed /trails. Curate self-guided heritage, food, cinema, architecture, textile and market routes. Candidate themes include Peshwa Pune, misal, Old Delhi markets, Mumbai cinema, Jaipur architecture and Varanasi textiles. Publish only sourced routes. Each includes a map, ordered stops, travel and visit duration, linked stories, accessibility notes, progress, resume, optional stamps and add-to-trip action.

**Prove** Walk through one real catalog trail, skip and resume a stop, inspect missing route data and verify manual completion remains separate from verified visits.

### D18 · Mood, overlooked places and short outings

**Entry** Proposed /outings. Choose two hours, half day, weekend or custom duration, origin, transport, budget and mood. Include nature, heritage, food, photography, date, family, shopping, culture and Surprise me. Offer walking distance, 5 km, one hour and day-away filters. Explain lesser-known recommendations with sources. Return practical alternatives using verified hours, dwell time, travel, return leg and known costs. Carry preferences into discovery.

**Prove** Try Pune with two hours and ₹500. Check feasibility or explain insufficient evidence. Test rainy weather, closed stops, missing price, no match and a changed start location. Offer a trip handoff without duplicating route editing.

### D19 · Collaborative travel boards

**Entry** Proposed /boards. Build a standalone signed-in board using existing catalog IDs and account identity. Support private creation, explicit invitations, owner/editor/viewer permissions, voting, notes, removal, revocation and conversion to a trip shortlist. Allow optional import from current device saves. Keep board membership independent of personal collections.

**Prove** Use two authorised test accounts and a non-member. Verify concurrent votes, revoked access, private record isolation, retry and repeat conversion. Link to D08 only after both surfaces pass.

### D20 · Monument scanner

**Entry** Proposed /scanner. Request camera or photo access on demand, offer manual search and return confidence-labelled catalog matches with correction and unknown paths. Link a confirmed match to a place, history and culture. Minimise retention and support deletion. Treat camera-aligned AR as a separate future capability requiring licensed assets and tracking evidence.

**Prove** Test permitted images of known and out-of-catalog monuments, denial, ambiguous results and deletion. Record provider, device and accuracy evidence. GPS proximity alone cannot establish recognition.

## Integration and release checklist

The first named phase owns each link unless the destination is shared trip UI, which stays with D15. Check off only after real end-to-end verification. Record individual LINK IDs for each pair in grouped rows.

- [ ] D01 → D02, D03, D05, D06, D07, D08, D09, D10, D12, D13, D16, D17, D18, D20. Verify all twelve formats, geographic scope and direct access to low-ranked features.
- [ ] D02 → D04, D05, D06, D07, D09, D12, D13, D14, D15, D17. Verify visit, briefing, local question, save and add to trip.
- [ ] D03 → D17, D18, D20. Confirm map, mood, trails and scanner resolve canonical places.
- [ ] D05 → D12, D13, D16. Verify historical story, related fashion, media rights and follow-up.
- [ ] D06 → D17 and D08 → D19. Verify dish-to-trail and private-to-shared selection.
- [ ] D09 → D06, D08, D10, D14, D17, D19. Reconcile map, stamps, journal, cookbook, collections, boards and spending.
- [ ] D11 → D01, D07, D08, D09, D10, D14, D15. Exercise all Home states before retiring redundant entries.
- [ ] D15 with D01, D04, D05, D06, D07, D08, D09, D10, D12, D13, D14, D17, D18, D19. Verify tips, festival planning, ledger, packing, memories, briefing and trip imports.

### Evidence and definition of done

1. Before each task record owner, baseline commit, touched paths, contracts and active dependencies. Capture before/after screenshots with task ID wherever browser access exists. Keep screenshots and progress updates outside commits.
2. Run relevant workspace tests and type checks. Use root npm test, npm run typecheck, npm run build and npm run test:browser for integrated releases with required services configured. Include Android device checks for camera, audio, media, offline storage and location. Exercise narrow and wide layouts, large type, reduced motion, keyboard, denied permissions, retries, stale responses, missing data and existing saved records.
3. Verify three journeys. Pune on a quiet day → local story → place → save → rediscovery. Festival dates → preview → accept or decline → ledger and companion. Completed trip → photo collage → Passport → private memory. Measure taps to first useful content, save-to-trip completion, repeat recommendations, unsupported answers and feature discovery using consented evidence.
4. Commit each verified task separately. Record ID, date, status, commit, files, tests, screenshots, blockers, remaining work and the five AGENTS.md report sections in the assigned progress file and conversation. Continue independent assigned tasks. Keep unavailable providers, licences, account tests and device checks visibly open.
5. Coordinate rollback by retaining previous routes, preserving records and disabling only the failing enhancement. For a release reaching main follow root AGENTS.md Render instructions, verify the expected commit and check homepage, /health and /health/ready.

Existing unrelated roadmap items such as pilgrimage, artisan booking, safety reports, conservation, membership and full interface localisation retain their existing tracking in [the feature matrix](../project-tracking/FEATURE_MATRIX.md). Preserve their routes and status during navigation cleanup.
