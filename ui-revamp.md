# ui-revamp · Aaroh

**Implementation command** — “Implement ui-revamp.md.”

When given that command, build the full redesign described here in the existing Aaroh app. This is a specification for implementation, verification and handoff. Start at the first incomplete milestone and continue through the final checks. The default design is approved for implementation unless the user gives new direction. Make routine visual decisions using this document. A concept review is optional.

## 1. Outcome and scope

A traveller should recognise Aaroh from a cropped screen without seeing its logo. They should also be able to plan a trip, find the next stop on a busy street, and save a memory with one hand. Use expressive travel imagery, print typography and regional illustration to give Aaroh its identity. Keep the controls predictable.

Apply this to the Expo app in `apps/frontend` on mobile web, desktop web, Android and iOS. Include all user-facing routes, overlays, navigation, loading, empty and error states. Refresh the actual components and their callers. Preserve deep links, authentication, data contracts, settings, saved plans, current drafts, old journal entries, offline behaviour and attribution. Use the latest planner and journal implementations found in the workspace. Screens may have changed since this brief was written.

This is a UI project. Present existing capabilities accurately. New AI pipelines, live inventory, social features, cloud sync, new tracking and backend changes are separate projects. If a feature described below lacks data or an implementation, give its current flow the specified visual treatment, omit unsupported controls and record the gap. Never manufacture visits, prices, reviews, availability, forecasts or destinations. Keep real user content intact.

## 2. Art direction — The Indian Travel Almanac

Use three influences in this order. The percentages express emphasis across the app.

| Influence | Share | What to take from it |
| --- | ---: | --- |
| Indian Travel Almanac | 70% | A magazine spread, a folded map, generous margins, serif headlines, portrait photography, captions and fine rules |
| India Pop | 20% | Hand-painted transport lettering, a bold colour block, a playful custom icon or an illustrated regional pattern |
| Modern Maharaja | 10% | A small architectural detail, a fine frame around a collectible, or one jewel-toned surface |

### Composition rules

- Give each viewport a clear first read. Use one dominant photograph, headline, illustration or working surface. Place the main action beside its subject. A traveller should see the purpose and next action before scrolling on a 390 × 844 phone at default text size.
- Use asymmetry deliberately. Try a large 7-column photograph facing a 5-column title and action, a side caption aligned with the image edge, or a full-width title above a narrow rail of dates. Alternate compositions as the content changes.
- Use one signature travel detail per section. A ticket edge belongs at the route summary, a stamped seal on a verified visit, a numbered route line on a day. Avoid recurring decorative serial numbers, random stickers and fabricated official seals.
- Put detail in artwork and editorial headings. Keep the reading surface flat. Prefer spacing, a fine rule or a change of paper tone between sections. Use a card for a selectable object, a distinct object such as a ticket, or a floating surface. Remove panel-inside-panel layouts.
- Replace generic gradient heroes, glass panels, decorative emoji icons, equal-weight tile mosaics and repeated pill buttons. A restrained scrim is appropriate where an image requires text protection. Reserve dark indigo for deliberate contrast, immersive media and navigation that needs it.
- Body text, controls and route information stay horizontal. Small decorative prints may rotate by up to 4°. Keep ornament behind content and outside touch targets. Never obscure accessibility focus with artwork.
- Use a quiet workspace for forms, schedules and maps. An ornate discovery screen and a sparse itinerary should still share the same type, controls and spacing.

### Regional art

| Destination | Palette accents | Motif and placement |
| --- | --- | --- |
| Rajasthan | Sandstone, Jaipur pink, indigo | A single carved window outline around the destination lead image |
| Kerala | Coconut green, ivory, ochre | A backwater shoreline along a chapter divider |
| Sikkim | Mountain blue, pine, snow | Layered ridgelines in the margin of a route summary |
| Goa | Cobalt, turquoise, coral | A small tile repeat on the edge of a food or neighbourhood spread |
| Varanasi | Saffron, burgundy, aged brass | Ghat steps as a chapter divider, or a river line connecting stops |
| Other or mixed destinations | Base palette | A simple route line and a relevant photo |

Choose motifs using explicit destination identity from existing data. Keep regional styling confined to artwork and accents. Retain consistent button, validation and selection colours. Use place-accurate images, avoid stereotypes, and reserve sacred imagery for meaningful cultural context. Use original or permission-cleared artwork and retain asset credits. Reuse the local curated media and guide art first. Never mislabel a generic photograph as a real stop.

## 3. Design system

### Colour roles

| Role | Value | Usage |
| --- | --- | --- |
| Indigo ink | `#17264A` | Headings, primary text, dark surfaces, icons |
| Warm parchment | `#FAF5E9` | Default canvas |
| Ivory | `#FFFDF7` | Inputs, elevated sheets and reading surfaces |
| Marigold | `#F5B82E` | Primary actions with indigo text and active highlights |
| Jaipur pink | `#E88C79` | Artwork and small highlights with indigo text |
| Peacock green | `#12665B` | Selected controls, positive status, selected actions with ivory text |
| Terracotta | `#B94732` | Decorative emphasis and illustrations |
| Slate | `#485469` | Secondary text on paper |
| Muted indigo | `#CAD2E4` | Secondary text on indigo |
| Rule | `#DED7C9` | Decorative separators on paper |
| Field outline | `#777365` | Essential input boundaries on paper |
| Error | `#9C3025` | Errors and destructive text on paper |

Use semantic tokens for canvas, text, selection, action, border, feedback and inverse surfaces. Define hover, pressed, focus and disabled states centrally. Test actual colour pairs including overlays. Provide a solid caption area when a photo is too variable for readable text. Use a two-tone focus ring where the background changes.

### Type

Use **Fraunces** for Latin display type, **Plus Jakarta Sans** for Latin UI and body, **DM Mono** for short timestamps, route identifiers and prices, and **Noto Serif Devanagari** for Hindi headings. Keep **Noto Sans** and appropriate platform fallbacks for multilingual copy. Check font coverage with real translated strings. Load only used weights once in `app/_layout.tsx`, bundle them locally and preserve readable fallback rendering. If a new font cannot be bundled, ship its role with the closest existing face and report the substitution.

| Role | Phone size / line height | Desktop size / line height | Weight |
| --- | --- | --- | --- |
| Editorial lead | 40 / 46 | 68 / 74 | 700 |
| Screen title | 32 / 39 | 46 / 54 | 700 |
| Section | 24 / 31 | 30 / 38 | 600–700 |
| Item title | 19 / 26 | 21 / 28 | 700 |
| Body and input | 16 / 24 | 16 / 25 | 400–500 |
| Button | 15 / 21 | 15 / 21 | 700 |
| Caption or metadata | 13 / 19 | 14 / 20 | 500 |
| Route time or price | 14 / 21 | 15 / 22 | 500 |

Use these as logical units before text scaling. Let long destination names wrap. Give Devanagari sufficient vertical space for marks above and below the line. Restrict uppercase to very short labels in scripts that support it. Use sentence case for actions. Keep long reading lines near 60–70 characters on wide screens. Align numerical columns and use Indian digit grouping for INR.

### Layout and shape

- Spacing scale in logical units — 4, 8, 12, 16, 24, 32, 48, 64, 96. Prefer 8 between related lines, 16 between controls, 24–32 between groups, 48–64 between major sections.
- Under 600 wide, use 4 columns, 16 outer margins and 12 gutters. From 600 to 1023, use 8 columns, 24 margins and 16 gutters. At 1024 and above, use 12 columns, 32–64 margins and 24 gutters. Cap main content at 1280, forms at 720 and prose at 720. Let maps use the remaining space.
- Collapse side-by-side controls when the content requires it. Account for safe areas, navigation, keyboard and browser zoom. Keep the active input and action visible. Never require horizontal page scrolling.
- Use 6 radius for compact controls, 10 for fields and buttons, 16 for feature media, 24 for sheet tops. Fully rounded ends are reserved for filters, avatars and a small number of status controls. Use one subtle shadow on floating surfaces. Avoid shadows on ordinary rows.
- Set a 44 × 44 minimum interactive area, 48 preferred and 56 in Suvidha large-target mode. Allow controls to grow vertically with text. Space adjacent destructive actions apart.

## 4. Component contracts

Implement the shared controls before replacing individual screens. Reuse existing public props or migrate every caller safely. Provide a development-only preview using fixtures for each component and state. Keep the preview outside customer navigation and production content.

### Buttons and navigation

| Variant | Appearance | Example |
| --- | --- | --- |
| Primary | Marigold, ink text, 48–52 minimum height, 18 horizontal padding, optional trailing arrow | Plan trip |
| Secondary | Ivory or transparent, ink label, thin contrast-safe outline | View map |
| Quiet | Text or icon and text, no filled rectangle | Change dates |
| Icon | 20–22 line icon centred in a 44–48 target with a descriptive accessible name | Save place |
| Destructive | Red text in a menu, explicit confirmation with solid red and ivory text | Delete memory |
| Toggle | Persistent outline when idle, green fill with ivory check and label when selected | Vegetarian |

- One visually dominant action in each task area. Use intrinsic width for desktop actions. Reserve full width for key mobile actions and short forms. Never present a long stack of cream action bars.
- Define default, hover, focus, pressed, disabled and loading states. Preserve width during loading, announce progress, prevent duplicate submissions and keep a reason for blocked actions nearby. Use a 2–3 unit focus outline and visible pressed feedback.
- Use one consistent family of stroke icons, starting with the installed Lucide set. Commission or draw original travel motifs where they convey meaning. Keep icon-only controls labelled for assistive technology. Pair unfamiliar icons with text.
- Preserve **Home · Explore · My Trips** and Profile through the avatar. Give the current tab a distinct icon treatment and short marigold underline. Keep visible labels. On desktop use a compact horizontal masthead aligned with page content. Keep active routes, return paths, hidden tab links and back behaviour working.

### Fields and selection

- A field has a persistent label above, a value, optional leading icon or unit, and one contextual hint or inline error below. Placeholder text is an example. Labels and values stay visible after entry. Use a 52 minimum height, 14 horizontal padding, 16 text and 10 radius. Avoid icons that duplicate the label.
- Empty field uses ivory and field outline. Focus adds a green ring. Invalid adds the red outline, explanatory text and an accessible error association. Filled values remain high contrast. Read-only values appear as text with an explicit change action when applicable.
- Use the correct keyboard and autofill semantics. Preserve cursor position while typing numbers. Format money on blur and review. Provide manual entry alongside sliders and steppers. Keep origin and destination labels distinct. Display local time clearly.
- Search fields include clear and loading controls, recent selections when already stored, and meaningful no-results feedback. Ignore stale responses. Large option sets use a searchable bottom sheet on mobile and anchored list or dialog on desktop. Support arrow keys, Enter, Escape and focus return.
- Use segments for 2–4 mutually exclusive choices and chips for independent filters. Show selection by icon or shape as well as colour. Wrap naturally. Long option sets have an explicit expansion control. Keep picked values visible when collapsed.
- Calendar shows start, end, intervening range, today and unavailable dates distinctly. Announce full dates, month changes and selected duration. Offer keyboard access and a direct date-entry alternative. Present friendly dates such as “24 Dec 2026” and keep existing ISO payloads.
- For a budget control, keep denomination and group/per-person scope visible. Pair an editable amount with a slider where a meaningful range exists. Show resulting total and per-person amount together. Explain minimums before submission and use the same rules as the API.

### Content, feedback and overlays

- Destination tile uses a 4:5 or 3:2 image, a place name, one useful detail and a save control. Keep the save target separate from opening the place. Lists can use a small thumbnail and hairline divider. Only crop decorative previews. Full photo views preserve the entire image.
- Use one header per sheet, a visible close affordance, and a footer only when confirmation is needed. Support safe-area padding, long scrolling content, keyboard dismissal, Escape and Android Back. Trap web focus during modal use and restore it on close. Confirm loss of unsaved work.
- Skeletons match final geometry. Show a concise status for long operations, meaningful progress only when measured, retry where recovery is possible and a useful next action on empty screens. Reserve alerts for urgent errors. Use nonblocking confirmation for saves and an undo action only where supported.
- Give offline, location denied, unavailable imagery, storage quota, expired auth and slow map loading distinct recovery paths. Keep existing drafts available during retries. Use destination-aware fallback artwork or a plain typographic layout.
- Remove internal feature IDs, roadmap phases, model commentary, debug text, generic benefit lists, duplicated instructions and system-oriented wording from normal screens. Keep material uncertainty, attribution, permissions, cost estimates and storage scope near the affected action. For example, “Opening hours unavailable” tells the traveller what to check.

## 5. Flagship screens

Build three concept studies first using the **same** planner fixture, with identical content at 390 and 1440 wide. Compare Almanac, India Pop and Modern Maharaja on readability, distinctiveness, action clarity and fit at narrow widths. Keep comparison images in temporary review output. Use the Almanac composition with selected details from the other two by default. Continue through implementation without requiring a separate design approval.

Use a clearly marked test fixture with Delhi → Gangtok, 24–27 December, two travellers and ₹40,000 total. Derive the year at runtime for date-sensitive tests. Never ship fixture data as a customer's trip.

### Home — the cover

**Files** — `app/(tabs)/index.tsx`, `components/home/`, `app/(tabs)/_layout.tsx`.

1. Compact Aaroh masthead and profile avatar. On mobile put the active journey or a travel invitation directly below. Keep the primary action visible at default phone size.
2. With no trip, use one editorial destination photo, an inviting headline and **Plan a trip** with **Explore destinations** as a quiet link. With a draft, use **Continue planning**. With an upcoming trip show destination, dates and **View itinerary**. During travel, surface today’s next stop and **Open today’s route**. For a completed trip, link to its available memories or a new plan.
3. Below the lead, use one short, curated discovery spread with a large image and two smaller related stories. Remove redundant launchers and repeated destination rails. Keep access to existing features through their relevant sections.
4. Desktop uses an offset image and type spread. Mobile lets the headline sit on paper beside or just below the photo. Never hide an essential action behind a rotating slide.

### Explore — the atlas

**Files** — `app/(tabs)/explore.tsx`, `app/search.tsx`, `app/states.tsx`, `app/state.tsx`, `app/destination/[id].tsx`.

1. Prominent search field, compact filters and one featured region. Keep search, filters and result count together. Show a clear reset when filters are active.
2. Use editorial groupings by actual destination, region or interest. Pair place photography with a short caption. On desktop use a 7/5 lead and varied lists below. On phones use one leading feature and compact result rows.
3. Preserve selected filters and scroll position on return from details. Offer a map switch where available. Provide an accessible list alongside geographic browsing.
4. Destination detail begins with name, region, image and save or plan action. Follow with visit facts, directions, local stories and nearby content. Keep pricing, hours and source status tied to the right place.

### Planner — the ticket desk

**Files** — `app/(tabs)/my-trips.tsx`, `app/state-selector.tsx`, `app/trip-preferences.tsx`, `app/itinerary.tsx`, `components/trip/`.

1. **Route and dates** — use a single ticket-shaped summary with linked origin and destination points, a discreet perforation between route and dates, and a comfortable date-range picker. Use the real destination image as a side panel on wide screens. On narrow screens, prioritise fields.
2. **Travellers and spend** — use a stepper and editable amount, clearly identified group/per-person units and an affordable daily figure where known. Surface any constraints before proceeding.
3. **Preferences** — show pace, stay and transport as compact choice groups. Group interests and available personal constraints under meaningful headings. Reveal optional detail progressively. Keep any existing must-visit, avoid, dietary, accessibility, arrival and departure fields usable.
4. **Review** — show the route, dates, party, budget and chosen preferences in one readable summary with section-level edit actions. Preserve state across steps and back navigation. Use one clear generation action. On desktop the summary may stay beside the form. On phones use a compact footer above the safe area.
5. **Generation** — retain the route summary, show concise truthful progress, handle long waits without a fake percentage and preserve choices if generation fails.
6. **Itinerary** — lead with destination, dates, budget and save state. Put day selection and the first stop ahead of secondary tools. Desktop pairs a timeline with a numbered map. Phone switches between the same day’s timeline and map without losing the selected stop. Keep directions and route order legible when map tiles fail.
7. Display real stop imagery, time, duration, travel leg, price and opening hours where available. Mark estimates and unknowns. Keep changes such as moving, replacing, pinning and removing in a contextual menu where implemented. Preserve locks, proposal review, undo and budget effects. Keep weather, costs, stays and transport directly reachable through named sections. Avoid fixed-height slides that clip text.

## 6. Remaining route treatments

All paths below are relative to `apps/frontend/app`. Include shared content rendered by these routes. Inspect newly added routes at implementation time and apply the closest pattern.

| Routes | Treatment and required behaviour |
| --- | --- |
| `index`, `welcome`, `guide-selector`, `(auth)/*`, `sso-callback` | Opening page of a travel book. One lead illustration, a clear guest path, compact sign-in fields, visible errors and safe return after authentication. Keep redirect-only routes lightweight. |
| `(tabs)/my-trips`, `trips`, `(tabs)/ai-plan` | Ticket wallet. Prioritise ongoing trips, distinguish drafts and past journeys, make resume and new plan clear, preserve legacy redirects. |
| `map`, `trip-companion`, `route-order`, `place-view` | Navigation workspace. Maximise map area, use numbered pins matching the list, place controls outside map credits, expose location state, directions and accessible list fallback. |
| `weather`, `rain-plan` | Compact day strip with readable forecast dates, source or uncertainty, indoor alternative and explicit apply or return action. |
| `budget` | Travel ledger. Align rupee figures, separate planned and actual spending, show remaining allowance and place add-expense within easy reach. |
| `packing-list/[tripId]`, `offline` | Potli checklist and download manager. Large check targets, grouped rows, saved progress, size and retry feedback where available. |
| `trip-chat`, `ask-bharat`, `place-hub`, `story` | Guide conversation or reading page. Give Aarohi a consistent portrait, keep the composer reachable, show sources and give proposed edits a clear before/after review. Distinguish destination narration from personal memories. |
| `passport` | Passport spread with an original cover, collectible stamps and visit details. Distinguish manual and verified visits. Make each memory accessible through the existing album link. |
| `feature/[id]` for Safarnama | Photo scrapbook. Timeline first, separate composer and reader, small date captions, batch photo selection, accessible reordering, cover choice and export inside its own action. Keep text-only memories beautiful. Preserve trip-stop prefills and storage warnings. |
| `(tabs)/food`, `food/[id]` | Regional menu and recipe book. Let food photography lead, show dietary information, keep serving adjustments and cooking steps readable. |
| `(tabs)/history`, `history/[id]`, `monument-time` | Museum exhibit. Captioned archive images, accessible chronological navigation, visible source details and comparison controls. |
| `(tabs)/festivals`, `festival/[id]`, `reminders` | Regional poster and calendar. Make dates, location and reminder state easy to scan. Separate confirmed dates from seasonal guidance. |
| `(tabs)/translate` | Pocket phrasebook. Large readable scripts, explicit language pair, swap, microphone, playback, copy and saved phrase states. |
| `listings`, `wishlist` | Compact directory. Distinct save and open actions, distance or area where known, honest price and availability wording. |
| `cinema`, `videos` | Dark screening room. Respect aspect ratios, visible playback controls, captions and attribution where provided. |
| `(tabs)/profile`, `showcase`, remaining `feature/[id]`, `credits`, `diagnostics` | Quiet grouped rows. Preserve settings, Suvidha, credits, help and feature access. Keep development details within explicitly requested diagnostic or roadmap views. |

## 7. Motion and accessibility

Use 100–150 ms for press feedback, 180–240 ms for selection and sheets, 300–450 ms for a single celebratory detail. Prefer opacity and transforms. Animate only after the underlying action succeeds. No action waits for an animation. Never replay celebrations on reload.

| Event | Optional signature treatment |
| --- | --- |
| Confirmed passport stamp | Quick stamp impression |
| Route generated | Draw the route once on a working map |
| Open saved trip | Ticket edge unfolds into the day view |
| Memory saved | Cover photo settles into the scrapbook |
| Destination changes | Regional illustration crossfades |

Honour device reduced motion and Suvidha together. Replace travel, rotation and scaling with immediate changes when either requests reduced motion. Keep status feedback available without animation. Support large type, keyboard-only use, screen readers, safe areas, directional navigation and 200% web zoom. Aim for WCAG 2.2 AA with 4.5:1 normal text, 3:1 large text and 3:1 meaningful UI boundaries. Test focus order, names, roles, selected states, modal dismissal, live announcements and non-drag alternatives. Decorative art must stay out of the accessibility tree.

## 8. Implementation sequence

1. **Baseline.** Read repository instructions including `apps/frontend/AGENTS.md` and the versioned Expo SDK 54 docs it references before coding. Inspect current routes, worktree changes and existing checks. Capture the current three flagship flows. Preserve unrelated changes. Use `docs/UI_UX_IMPROVEMENTS.md` if available for background. This file supplies the visual direction.
2. **Concepts and tokens.** Produce the three comparison studies, select the default blend and implement semantic roles in the existing `constants/colors.ts`, `typography.ts`, `spacing.ts`, `theme.ts` and related editorial styles. Inspect `fonts.ts` and font loading first. Preserve legacy colour meanings until each caller migrates. Changing the global dark background alone can break light text.
3. **Control library.** Start from `components/common/EditorialControls.tsx`, `PressableScale.tsx`, `Button.tsx`, `JourneyScreen.tsx`, `SectionHeader.tsx`, `PlaceCarousel.tsx` and existing specialised controls. Consolidate duplicate variants. Include the development preview and all interaction states. Use existing Expo and React Native conventions, platform files for platform-specific behaviour and responsive container measurements.
4. **First complete journey.** Migrate the app shell, Home, Explore, destination detail, trip setup, review, itinerary and My Trips. Demonstrate a complete guest flow and signed-in save/resume where credentials are available. Verify phones first, then tablet and desktop. Keep redirects and links stable.
5. **Travel tools.** Migrate maps, companion, route order, weather, editing, spending, packing, offline, translation, Passport and Safarnama. Verify returning from tools preserves the current trip and day.
6. **Discovery and account.** Complete all remaining routes in section 6. Migrate shared dialogs and dynamic feature states. Remove obsolete styling and dead imports after the last caller moves.
7. **Polish and verification.** Add signature motion, check regional fallbacks, optimise images and fonts, run the matrix below and correct defects. Inspect screenshots at both extremes. Avoid shipping duplicate font packages, oversized decorative assets, invisible autoplay or a second map mounted offscreen.

Keep milestones independently reviewable. Follow the user's current commit instructions, stage only relevant changes and keep any unrelated work intact. A partial rollout, a style guide alone or screenshots alone do not fulfil “Implement ui-revamp.md”. Leave deployment to an explicit deployment request.

## 9. Verification and acceptance

Run from the repo root. Inspect each script’s prerequisites first. Use an isolated test profile and fixtures for writes.

```sh
npm run typecheck -w frontend
npm run lint -w frontend
npm test -w frontend
npm run build -w frontend
node scripts/frontend-route-coverage.mjs
node scripts/ui-redesign-acceptance.mjs
node scripts/core-journey-accessibility.mjs
node scripts/generated-trip-accessibility.mjs
git diff --check
```

Run relevant existing browser, trip, map, journal, budget and accessibility checks for changed journeys. Adapt stale selectors to intentional wording and navigation changes while retaining behavioural assertions. Add targeted regression tests for gaps such as calendar range edits, keyboard sheet dismissal, budget conversion and preservation of selected days. Use available local test tools. Record checks blocked by credentials, platform or external services precisely.

| Check | Required evidence |
| --- | --- |
| Responsive layouts | Inspect 320, 390, 768, 1024 and 1440 wide, plus phone landscape. No clipped actions, overlapping labels, obscured keyboard fields or page-level horizontal scroll. |
| Visual identity | Review Home, Explore and Planner beside each other. One purposeful focal point per view, recognisable type and palette, distinct compositions, consistent controls. |
| Inputs | Empty, filled, invalid, disabled, loading, focused and long-value states. Type a long Indian place name, Hindi text and a large INR amount. Change dates, return to a prior step and confirm values persist. |
| Navigation | Test guest and signed-in entry, deep links, browser Back, return from place detail, trip resume, old saved trips and existing journals. |
| Accessibility | Complete planning and memory creation using keyboard alone. Test large text and reduced motion, inspect screen reader labels and run contrast checks. Use VoiceOver or TalkBack where available. |
| Resilience | Slow or missing photo, denied location, unavailable map tiles, empty search, API failure, interrupted auth, offline access and storage errors each retain a recovery path. |
| Evidence | Capture before and after screenshots of the three flagship screens, itinerary, a complex form, Passport and Safarnama on phone and desktop. Include a representative error, empty state and large-text view. Keep review artifacts outside production assets. |

### Final handoff

Report implemented routes, reusable controls, key visual decisions and any deviations from these defaults. Include screenshot locations, checks run and results, unverified platforms, remaining blockers and relevant commit IDs if committed. Claims about native behaviour require native verification. A resized browser verifies responsive web only.
