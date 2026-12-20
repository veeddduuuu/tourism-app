# Aaroh · Android-first UI implementation sheet

UX02 · 17 December 2026 · Expo SDK 54 · React Native · Expo Router · apps/frontend

## Execution contract for the implementing agent

**“Start implementation” means implement only the next unfinished batch below, beginning with 1A. Then stop and report.** “Continue” resumes the next batch. “Implement phase N” authorizes only the remaining batches of N, in order, with a verification and commit boundary after each. Never run all five phases from a generic start instruction. This sheet and the accompanying planner mockups contain the complete brief.

Use this order and visual direction over earlier design briefs, including any instruction in docs/ui-revamp.md to continue automatically. Follow the assigned worktree and AGENTS.md, including Expo version guidance. Read current architecture, allocation, progress and dirty files first. Preserve unrelated work. Use the installed stack, existing artwork, API contracts, links, IDs, route params, accessibility settings and saved data. No backend redesign, fake content, new billing, deployment or Play submission in this scope.

**Working method for low and medium reasoning settings**

1. Find the last verified UX02 batch in apps/frontend/FRONTEND_PROGRESS.md and confirm against Git. Read the shared rules, that batch and only its inventory rows. Start with the existing component and its callers. Avoid broad replacements. Resolve shared component changes before editing individual screens.
2. Capture the current route before changing it. Implement the full interaction and feedback states for this batch. If it spans more than four substantial screens, take one listed group at a time, save a checkpoint and resume within the batch. Never expand the scope to fill a session.
3. Run the batch checks and common gate. Commit by batch, then record ID, date, status, files, tests, screenshots, commit, blockers and exact next step. Update PROFESSOR_UPDATES.md and provide a short walkthrough. Record failures honestly. Continue independent work only within authorized scope. Never mark a skipped check as passed.
4. A missing provider does not block layout design. Specify its entry, permissions, input, result, unavailable and retry paths. Build the view against existing typed data where possible, withhold unsupported actions from production and keep a safe deep-link fallback. A design-only slot stays documented until real support exists.

## Product direction

A traveller should find a place, plan a trip, get help on the road and collect memories without knowing Aaroh's internal feature names. Use the character of a printed Indian travel guide. Let a photograph, route line, stamp or regional illustration identify the experience. Use one calm canvas throughout. Keep the strongest visual emphasis on the traveller's next action.

| Persistent tab | First useful content | Contextual shortcuts |
|---|---|---|
| Home | Search and one adaptive next action | Ask Bharat, Get started, regional picks |
| Explore | Map/list and region discovery | Food, festivals, history, textiles, cinema, local expertise |
| Trips | Active journey, draft or Plan a trip | Saved trips, packing, daily itinerary, spending |
| Tools | Translate, nearby stays and food, weather | Phrases, essentials, available downloads, trip utilities |
| You | Passport, memories, saved places | Account, reminders, guide, accessibility, privacy, replay help |

Five short labels and consistent line icons. Keep labels visible. A selected destination has icon, text and an indicator. Preserve per-tab position and nested Back. Detail screens use one compact back affordance and title. Remove duplicate Back/Explore blocks. Back on a cold link returns to the logical parent. Preserve old URLs and aliases. Avoid replacing a user's draft when browsing. Keep a searchable feature directory under You, also reachable from Home. Index familiar names and branded names together, such as “Packing · Potli AI”. Keep claims consistent wherever a feature appears.

## Shared visual contract

The proposed default is a warm light theme for the whole product. Use a dark scrim locally over a photograph or immersive player only. Retire alternating navy pages, pale inset posters, orange button walls and arbitrary per-screen gradients. No second theme in this pass. Keep the brand mark and regional artwork.

| Role | Value and use |
|---|---|
| Canvas / surface / subtle | Sand #F8F5EE · white #FFFFFF · sage #E7F0EB. Use one canvas from status inset through bottom inset. |
| Text / secondary | Ink #182E30 · slate #506361. Apply to labels, input values and readable placeholders on light surfaces. |
| Action / press / inverse | Deep teal #075B53 · #06443E · white. One filled primary per decision area. |
| Accent / emphasis | Marigold #F4B94F with ink for small highlights. Terracotta #994323 for editorial emphasis. No white on yellow or bright orange. |
| Line / input edge / focus | #D9E0DA decorative dividers · #71817D meaningful edges · #075B53 focus ring with white separation on dark areas. |
| Feedback | Success #176342 · warning #824608 · danger #A02C32 on light. Include icon and plain text. |

- Use existing loaded fonts. Playfair Display Bold for one editorial headline at 30/36, optional 34/40 on spacious covers. Plus Jakarta Sans Bold 21/28 for sections and 16/22 for actions. Noto Sans 16/24 body and 14/20 secondary, matching script fonts including Devanagari. Let accessibility scale reflow. Avoid all-caps paragraphs and tiny tracking-heavy badges.
- Use 4/8/12/16/24/32 dp spacing, 16 dp side gutters, 24 between sections and 12 between related controls. Aim for a 56 dp toolbar plus inset. Root and scrolling content fill the viewport. Apply each inset once. Avoid fixed screenshot heights and extra bottom bands. Verify browser toolbar collapse independently of Android gesture navigation.
- Primary button minimum 52 dp high, 16 horizontal padding, 14 radius, verb plus optional meaningful 20 dp Lucide icon. Secondary uses a quiet outline or tint. Tertiary uses a text action. Destructive actions require confirmation or undo. Design pressed, focused, selected, busy and disabled states. Preserve label width while busy. Prevent duplicate submissions. All targets at least 48 × 48 dp.
- Inputs use one background, one outline, persistent label, clear action and inline validation. Multiline answers grow. Use a keyboard-aware footer for forms. Keep the active field and action visible. Segments are mutually exclusive. Chips are for short optional filters only. Use a searchable sheet with full-width wrapping rows for long names. Show active filters and Clear. Back closes the sheet first and restores focus.
- Distinguish page types. A destination uses a 4:3 photo with a saved toggle and caption. A trip uses a date strip, route line and ordered stops. A utility opens on its controls. A collection uses stamps or journal thumbnails. Settings use grouped rows. Use 16–20 dp image corners, 12–16 dp inner padding, thin separators and minimal elevation. Avoid cards within cards. Keep licensed image credits, accurate crops, text alternatives and a deliberate fallback when artwork is missing.
- Limit motion to short 150–220 ms feedback. Honour reduced motion and Suvidha. No automatic carousel advance, surprise voice, animated background behind long text or mascot covering actions. Maintain 4.5:1 body and 3:1 large text/control contrast. Provide accessible names, roles, state, focus order, announcements and non-gesture alternatives.

## Copy and system-message policy for every batch

Review rendered strings in routes, shared components, constants, locale resources, toasts, dialogs, loading, account gates, API responses, empty states and accessibility labels. Catch server-originated copy at the presentation boundary. Never edit user notes, source quotations or legitimate answer text through a global string filter.

| Observed issue or pattern | Required treatment |
|---|---|
| “Reviewed source pilot”, “question grammar”, passage counts, roadmap targets, “integration pending”, demo status and implementation notes | Remove from traveller views. Keep engineering details in internal documentation. Scope information belongs beside the relevant action. |
| “An honest limit” and long capability essays | Show one precise limitation when relevant. “I don’t have an answer for that yet. Try a question about Teej or Kalbelia.” Keep real disagreements and sources visible. |
| “Search catalog”, “No catalog cities match” | Use “Search” and “No cities found. Check the spelling or try another city.” |
| “AI NARRATION · CATALOG GROUNDED” or “UNGROUNDED” | Use “AI narration” and Sources. For unsupported content show “We couldn’t verify this story” before playback. Never present fiction as history. |
| Raw error.message, request paths, HTTP codes, stack traces, service names, environment variables, database checks | Map error categories to short, localised messages and a useful action. “We couldn’t load your trips. Try again.” Keep redacted technical diagnostics outside consumer UI. |
| “Browser local”, storage quotas and test instructions | Say “Saved on this device” or “Saved in this browser” only when true. Explain loss risk before removal. If saving fails, say so and keep the draft. |
| Unavailable tools, demo links, unsupported payment or booking actions | Suppress dead controls. From an existing link explain availability briefly and link to a working alternative. Preserve external attribution and distinguish outbound links from in-app transactions. |

Retain AI identification where content is generated, estimate labels, verified versus manual visits, dates and uncertainty, location purpose, consent, safety limitations, account boundaries, authorship and licensing. Never hide a failure to create the appearance of success. Use a typed message mapper with tests for offline, timeout, access denied, sign-in required, invalid input, unavailable service and unexpected responses. Keep the previous result during refresh when safe. Provide skeletons matching content, empty states with one recovery action, and Retry that preserves inputs. No synthetic progress or invented place data.

## Baseline audit and acceptance examples

Reviewed five supplied phone screenshots, route source and 60 Firefox entry captures at 390 × 844 from a fresh local Expo web export. Enumerated all 51 non-layout route files, including two index files resolving through the same root, redirects and nine additional named feature variants. Direct opens used a guest profile and unavailable service states. Dynamic ID 1 exercised fallbacks. These captures establish first-viewport evidence only. They do not validate a signed-in session, successful provider responses, real itinerary, device permissions, hardware or native styling. Reopen populated screens with real records during their batches. Do not reproduce browser chrome or system screenshot notifications.

**Three mandatory visual regression cases**

- **Hotels & restaurants, supplied image 1.** The form and three chip grids consume the screen before a result. Remove the double-framed pale field, low-contrast hint, repetitive intro, booking promise and provider terminology. Order the screen as Nearby → Stays / Food → labelled city search with clear and submit → Use my location → Filters with count → results. Show location purpose next to the action. Put distance, rating and price in a sheet with Reset and Apply. Only show supported criteria. State “Only places with a listed price are shown” when that filter applies. Respect unknown values. On an ordinary 390 × 844 screen the first loaded result must begin above the fold. Retain list position when editing a filter.
- **Ask Bharat, images 2–3.** Multiple introductory panels and four uneven buttons push the actual question off-screen. Order as Back + Ask Bharat → “Ask about Teej or Kalbelia in Rajasthan, in English.” → editable region and optional context disclosure → labelled question → Ask → two short suggested questions and More. Keep the composer and submit visible at default scale. Selecting a suggestion fills the field for editing. On submit scroll to the answer, retain the question, show named source links and flag conflicting dates inline. Keep unsupported questions, retry and genuine uncertainty. Remove the pilot block, canned limitation footer and default resident-testimonial prompt.
- **Interactive map, images 4–5.** A long wall of orange region buttons precedes the map. Order as Back + Explore India → Map / List → Find a state or territory → visible IndiaMap → selected state sheet with View places and Plan here. Use the same selection in both views. The map starts in the first viewport. List mode and search provide access to every available region, including those without an outline. Test Andaman & Nicobar, Arunachal Pradesh and the longest returned territory at 320 dp and doubled text. No touching text edges, forced abbreviations or clipped names.

## Five phases and bounded batches

Each checkbox represents one independently resumable implementation request. Low suits local presentation changes. Medium suits navigation, persistence and multi-screen interactions. The inventory below supplies the exact component order and guided action for every feature. Stage those actions with their owners.

### Phase 1 · Shared visual system and navigation

- [x] **1A · Medium · Foundation.** Inspect constants/colors.ts, theme.ts, typography.ts, spacing.ts, editorialStyles.ts, app.json, app/_layout.tsx and components/common. Consolidate EDITORIAL and COLORS behind semantic roles. Inspect inline hex, inherited overrides, placeholder props, gradient stops and per-route status bars. Migrate Button, PressableScale, EditorialControls, ReadableText, JourneyScreen, QueryFeedback and their focus/disabled states. Introduce the error mapper. Use Search and the no-trip itinerary fallback as reference screens. Keep temporary legacy role mappings coherent until consumers migrate. Never globally invert foregrounds. Align splash, loading, navigation background and system icon contrast when switching defaults. **Pass** when Search, empty itinerary and one unmigrated dark consumer are legible throughout launch, typing, loading and failure. Check other shared callers for regressions.
- [x] **1B · Medium · App shell.** Update (tabs)/_layout, AnimatedTabBar, AppHeader, Home and the new (tabs)/tools. Keep public route names. Route food, festivals and history back to Explore, Translate to Tools and Profile to You. Preserve Trips aliases. Replace the tall Home poster stack with search, the single adaptive action, Ask Bharat and compact content previews. If a trip is active, prioritise the next stop, then draft resume, then a new plan. Provide anchor IDs for the four tour targets now. Build the Tools list using real destinations. **Pass** when each tab retains state, Home actions work for guests, Back never loops and a detail deep link has a safe exit.

### Phase 2 · First launch and ongoing guidance

- [x] **2A · Medium · Welcome and introduction.** app/index.tsx currently redirects to tabs. Read lib/prefs.ts onboardingDone during normal bootstrap before rendering Home. Honour existing completed flags. Let deep links, recovery and sso-callback finish first. Storage errors must allow guest entry. Reuse welcome.tsx, Aarohi and BackdropVideo with a still fallback. Show brand, one short welcome line, Get started, Continue as guest, Sign in, Suvidha and Skip. No upfront permissions. Guest or Skip completes intro and opens Home. Successful voluntary login respects the return destination. Cancelling returns to Welcome. Suvidha returns without prematurely completing onboarding.
  - IntroPager has three swipeable cards, visible Next, Back, Skip and announced position. “Discover India” shows places, dishes and celebrations. “Plan your days” previews dates, budget and packing. “Travel and remember” previews translation, Passport and Safarnama. Use real owned art, one example and a short line per card. Last card offers Try the tour or Explore on my own. Until 2B is wired, only expose working exits.
  - Store slide position separately from completion. Resume an interrupted first run. Replay never clears personal settings. **Pass** fresh launch, upgrade with flag, killed app, Skip from each slide, guest, cancelled sign-in, deep link and reduced motion.
- [x] **2B · Medium · Live tour and Get started.** Add TourAnchor, TourPrompt, GetStartedCard and a shared progress store. Highlight the real tab first when changing areas, then the named control. Scroll into view, measure after focus/layout, remeasure on keyboard or size change and leave the target tappable. Place one short prompt above or below it. No fake screens. TalkBack announces instruction, progress and target. Provide Skip step, End tour, Android Back to pause and Resume. If an anchor cannot mount, stop waiting, offer Open feature or Skip and keep progress intact.
  - Home → Search India, “Tap Search to find a place.” Trips → Plan a trip, “Open the planner to choose your destination.” Tools → Translate, “Open Translate to try a phrase.” You → Cultural Passport, “Open your Passport to see your visits.” Count each distinct destination on successful focus, including organic visits. Never count tab presses, placeholders, failed navigation or skipped steps. No account, submission or permission is required to earn progress.
  - Show 0/4 through 4/4, checkmarks, progress bar, next task and Hide on Home. Collapse on completion. You → Feature guide reopens the checklist and replays guidance. Persist version, completed IDs, dismissal and paused step per guest or signed-in account. Never include location, text or images. Keep intro completion separate. Test sign-out isolation, duplicate visits, restart, out-of-order completion, unavailable targets and replay. For every other enabled feature expose optional contextual help using the inventory action, anchored to the real control and dismissed on the corresponding change. Never auto-confirm sensitive actions. Register these hints as later screens land.

### Phase 3 · Discovery and culture

- [x] **3A · Medium · Find a place.** Explore, search, states, state and map. Replace repeated tinted menu tiles with a destination-led cover, visible categories and a list alternative. Share region selection with the planner where appropriate. Group results by type with useful snippets. Preserve queries, pagination and return position. Apply map regression case. **Pass** search → region → place → Back and map/list selection parity.
- [ ] **3B · Medium · Place experience.** destination/[id], place-hub, place-view, story and ask-bharat. Prioritise place name, photo, Save, Plan and directions. Keep local food, sights, Sthanik Gyaan and narration in context. Separate local AI guidance from reviewed Ask Bharat answers. Fix the raw network path visible on place-hub and retry-only place pages with no clear exit. Reserve photo recognition and conservation entries behind availability. **Pass** Ask Bharat regression case plus unknown, conflict, unavailable narration, denied GPS and missing place.
- [ ] **3C · Low · Cuisine and festivals.** (tabs)/food, food/[id], (tabs)/festivals, festival/[id] and reminders. Replace database explanations and duplicate offline errors with a single helpful state. Use dish imagery, readable ingredients and numbered cooking steps. Keep diet filters, portion adjustments, month selection, saved reminders and account return. Seasonal dates cannot prefill a confirmed event. **Pass** filter → detail → Back, missing recipe and signed-out reminder.
- [ ] **3D · Low · History and media.** (tabs)/history, history/[id], monument-time, cinema and videos. Use a timeline spine and era selector, lead comparisons with dated images, keep slider buttons and attribution. Remove cinematic roadmap panels. Distinguish still-photo motion from actual films. Keep Kaal Darshan removed. **Pass** keyboard comparison, missing media, pause, playback exit and reduced motion.

### Phase 4 · Plan and travel

#### Mobile visual references · UX04

Review the PNGs below before editing 4A or 4B. In the repository, the [planner mockup gallery](planner-mockups/index.html) also shows the scrollable artboards. Match the PNGs for composition, spacing, hierarchy, icons, control styles and the first viewport. Use the existing Expo components and live state to implement them. The trip, prices and schedules shown are design examples. The Hawa Mahal thumbnail is credited to Donvikro under CC BY-SA 4.0. [Photo credit](https://commons.wikimedia.org/wiki/File:Hawa_Mahal,_Jaipur,_Rajasthan,_India_in_2026.jpg)

Use the sand canvas, white form surfaces and sage selections from the shared visual contract. Use Playfair on the main heading, Plus Jakarta on controls and Noto Sans on supporting text. Use 20 dp Lucide line icons. Keep the 56 dp toolbar, 16 dp gutters, 48 dp targets and 52 dp primary action. Put one Route / Budget / Style / Review progress strip beneath the toolbar, with text and underline indicating the current step. Keep one footer above the bottom inset or keyboard. Allow the body to scroll independently. The 390 × 844 reference frames include illustrative system insets. Read the real insets from the device. At 320 dp or large text, stack the paired fields and supporting actions as needed, allow labels to wrap and preserve the order.

##### 4A · Route

<img src="planner-mockups/route.png" width="390" alt="Route mockup showing linked From and To fields, travel dates, arrival and departure times, and the Set budget footer.">

Show full-width **From** and **To** labelled fields with search icons and a thin route line at their left. Use the existing searchable city flow. Put the date range and derived duration together. Start and End open TripCalendar on the corresponding date. Put optional arrival and departure times below. Show field errors next to the corresponding field. Keep **Set budget** and the short route summary in the footer. Missing required fields disable continuing and leave entered values in place.

##### 4A · Budget

<img src="planner-mockups/budget.png" width="390" alt="Budget mockup showing traveller count, budget unit, amount, derived totals and spending targets.">

Use a Traveller row with 48 dp minus and plus controls, then a two-option **Whole trip / Per person** selector, large INR amount field and a compact sage block for derived values. Below it, use the existing BudgetSplit with a proportional bar, labelled amounts and percentages. **Adjust** expands the block inline and scrolls it into view. Use 48 dp controls for the 5-point adjustments to Stay and Transport. Show the remaining Food & visits share and the rule beneath. **Done** collapses the block while retaining current values. For a day trip omit the Stay row and recompute the other shares. Preserve the group cap on unit changes. Keep **Travel style** in the footer. [Expanded spending controls](planner-mockups/budget-adjust.png)

##### 4A · Style

<img src="planner-mockups/style.png" width="390" alt="Style mockup with three stacked travel style options with photographs, Local culture selected, and two expandable preference rows.">

Stack Slow escape, Local culture and Active days as full-width selectable rows with a photo on the left, name and short description in the middle and a selection icon on the right. Use the sage surface and teal outline for the selected row, with a checked icon and announced selected state. Use the project's Kerala, Jaipur and Raigad photos. Expand **Pace, stay & transport** and **Interests & trip needs** inline to show all existing fields. Show the effective choices after manual overrides. Keep **Review trip** in the footer.

##### 4A · Review

<img src="planner-mockups/review.png" width="390" alt="Review mockup with route, dates, budget and travel style in four labelled rows and a Plan my trip footer.">

Use one white summary divided into four rows. Give each row an icon, readable values and an **Edit** action with a specific accessibility label. Route and Dates return to the same Route step and focus the matching control. Budget and Style return to their own steps. Editing returns to Review with other values intact. Use a short estimate notice and a single **Plan my trip** footer action. On submit keep the route summary, show the existing progress and Stop waiting actions and prevent repeat submission. If generation fails, use the same frame with **Try again** and **Edit trip details**. Preserve the draft.

##### 4B · Itinerary

<img src="planner-mockups/itinerary.png" width="390" alt="Itinerary mockup showing the Jaipur trip header, total and remaining budget, selected day, timeline and Start trip and Trip tools actions.">

Replace the four-step strip with a compact itinerary toolbar and **Save** action with saved, busy and sign-in states. Lead with destination, date and one small credited thumbnail when available. Put estimated total and remaining budget together. Follow with the day selector and the selected day's timeline. Show up to three day buttons in the first view. For longer trips keep the strip scrollable and offer a labelled day picker so every day is reachable without a swipe. Keep **Map** and **Edit stops** next to the day heading. Place each stop on the timeline with time or unscheduled state and a place link. Render conflict text and an icon on the affected stop. Keep directions, travel allowances and day notes with their related stop or day.

Keep **Start trip / Return to Companion** fixed at the bottom alongside the secondary **Trip tools** disclosure. Opening tools retains selected day and scroll position. Below the timeline keep the existing Trip details views, including Budget. The budget view leads with the estimated total, requested cap and remaining or over-budget status, then per-person and group-per-day views and labelled category amounts. **Track spending** opens the supported ledger. Keep estimates and actuals separately labelled. [Itinerary budget detail](planner-mockups/itinerary-budget.png)

**Edit stops** opens the selected day's editor. Expand one stop at a time. Expose lock, move, replace or remove only where each is permitted. Keep Add stop and Optimise day under the list. Show estimated changes before enabling **Apply changes**, and make Cancel return to the original plan. [Stop editor with a timing conflict](planner-mockups/edit-stops.png)

**Visual acceptance.** Compare before and after at 390 × 844 with the same content and state wherever possible. In 4A capture Route, collapsed and expanded Budget, Style and Review. In 4B capture the populated itinerary, its budget detail and an expanded stop. Use the shared verification gate for narrower screens, large text, slow loads and empty states. Existing planner captures remain available as baselines in apps/frontend/evidence/Planner-*.png and TP04-*.png.

#### Existing planner work to preserve · UX03 · reviewed through 94cd693

These changes already exist on local main. Keep the five phases and 15 batches. Use these checks whenever a shared component touches the planner, including in Phase 1. Refresh screenshots against the current checkout before restyling. If a checkout lacks BudgetSplit or the schedule tests, verify branch history before rebuilding anything. The baseline below describes implemented behaviour. The open checkboxes track redesign and acceptance.

| Batch | Existing behaviour and evidence | Regression check before closing the batch |
|---|---|---|
| 4A · Setup · 8b28730, ac8dffc | Trips → Plan a new trip → destination → Route → Budget → Style → Review. Keep responsive origin choices, calendar, arrival/departure, party and editable summary. The three photo presets are Slow escape, Local culture and Active days. They initialise pace and interests. Preserve manual refinement, stay, transport, food, accessibility, must-visit and avoid fields. | Choose Local culture, override pace, review, go Back and return. Check changes survive. Switching group/per-person display repeatedly must preserve the original group cap, including ₹40,000 divided among three. Test 320 dp and large text. |
| 4A · TP04 · 8a373a5 | Budget → Adjust → BudgetSplit → Done. Show amount and percentage for Stay, Transport and the remaining Food & visits. Preserve optional preferences.constraints.allocation with integer stay and travel percentages. Step by five percentage points, reserve at least 5% each for transport and daily spending, and at least 5% for overnight stays. Same-day trips set stay to zero and hide lodging. Existing clients may omit allocation. | With two people and ₹40,000 total, set 40% stay and 25% transport. Expect ₹16,000, ₹10,000 and ₹14,000. Check review and submitted request, switch to a day trip, then back to overnight. Keep targets advisory for hotel, travel and itinerary suggestions. Never force estimates to equal targets. |
| 4B · Controls · 944c7f8 | Keep compact Start trip / Return to map, Trip tools and save status. Preserve selected day and city for nearby stays and food. DayRouteEditor expands one stop at a time. Keep add, move, lock, replace, remove and optimise available. | Select day two, open tools, follow a nearby link and return. Edit stops, switch the expanded stop and check that locked stops stay fixed. Preserve a visible way back to saved trips. |
| 4B · Schedule · b4b2e1d | lib/daySchedule.ts feeds DayTimeline and route previews. Respect simple listed hours, explicit closed weekdays, travel time, breaks and departure buffer. A conflicting stop stays visible with a reason and consumes no travel time, visit time or location change. | Check a late opening, closed weekday and departure conflict in both views. The next feasible stop must use the last feasible location. Unknown or complex hours require confirmation. Never infer a closure from missing data. |
| 4B · Estimates and editing · 021be71, 34f7ff4 | Trip details → Budget shows actual estimated category amounts and percentages for Stay, Transport, Food & activities and Other, plus per-person and daily group averages. Match the stay to its estimate where possible. Save the requested cap separately. Regeneration over cap must ask for a revision without silently cutting estimates or overwriting the plan. | For a ₹40,000 cap and ₹15,600 estimate show ₹24,400 remaining, ₹7,800 each for two. Test exact cap, overrun and cancellation. Verify the original cap and totals after account save/reload. Keep an overrun visible in text, independent of colour. |
| 4C · Spending boundary | Keep three concepts distinct throughout setup, itinerary and budget.tsx. Targets guide generation, estimates describe the proposed trip, and the ledger records user-entered spending. | Adding an expense changes actual spending only. Never seed expenses from estimates or silently change the cap. Test ledger reload where supported and an honest fallback where unavailable. |

**Evidence and remaining work.** See apps/frontend/evidence/Planner-{Style,Editor,Schedule,Costs}-*.png and TP04-*.png, with walkthroughs at 9187d8f and 94cd693. The recorded browser walkthroughs used example plans. Native Android, real account persistence and live generation with custom allocations still need verification. Preserve the existing travel-style photos and cost information while migrating colour, spacing, contrast and touch targets. Reuse the schedule warnings in later trip review work. A unified automatic repair flow remains separate.

- [ ] **4A · Medium · Trips and planning.** (tabs)/my-trips, trips, (tabs)/ai-plan, state-selector, plan-with-aarohi and trip-preferences. Use PlanningDesk, TripCalendar, one step indicator and a sticky summary above the keyboard. Replace repeated artwork and crowded destination chips with a searchable list. Keep manual entry alongside natural-language planning. Preserve origin, dates, party, INR totals versus per-person budget, pace and review. Gate Tirtha Yatra to supported circuits. **Pass** draft resume, direct planner alias, invalid dates, edit parsed brief and large-text keyboard navigation.
- [ ] **4B · Medium · Itinerary and editing.** itinerary, trip-chat, rain-plan and route-order. Empty itinerary currently resembles unstyled text on a blank screen. Give it a title, clear Plan a trip and Saved trips actions. Use the same treatment for missing chat/day context. On a real plan show day selector, DayTimeline, stop links, estimates, travel warnings, Save and Start trip. Keep the labelled Trip tools disclosure and make its expanded state accessible. Present changes before confirmation. Preserve locked stops, undo and retry semantics. Distinguish estimated route distance from directions. **Pass** slow generation, stop waiting, retry without duplicate creation, resume, revised totals and unchanged original on cancel.
- [ ] **4C · Medium · Trip Companion.** Make Companion the active-trip home. Deliver the guide, culture and memory loop in the order below. Keep packing, spending and nearby essentials in Companion's Trip tools with a return to the same day. Keep the itinerary, its editing flows and its Trip tools. Starting or resuming a trip opens Companion. **Pass** the walkthrough and failure checks below.

#### 4C product direction · Guide, immerse and remember

Companion should respond to the traveller's situation. Aarohi's advice appears beside the affected day or stop. The Cultural Lens helps the traveller notice something about the place. Safarnama and Cultural Passport show what the traveller experienced. These are three reasons to keep Companion open during the trip and return afterward.

##### The Companion home changes across the day

**Entry.** My Trips shows **Open Trip Companion** for the active trip, with the next stop when available. The itinerary footer keeps the established primary action and Trip tools layout. Its active-trip primary label is **Return to Companion**. Use the trip and day already carried by the itinerary handoff. Starting a trip and enabling location are separate actions. Ending the trip closes the active view and offers the trip's Safarnama. Stopping location leaves the trip open.

On mobile use a sand canvas, compact trip-and-day header, one lead card and one clear primary action. Use the same scroll and safe-area rules as the planner. Put **Today · Explore · Journal · Passport** inside Companion as trip-specific sections, with an accessible current-section label and no duplicate bottom bars. Today is the default entry. Map and List stay one tap away. Keep a visible tracking indicator and a direct pause or stop control while location is active. Put the day picker and trip controls in the header area. Keep Directions and Mark visited within reach in the active-day view.

| Moment | First viewport in Today | What follows |
|---|---|---|
| **Morning** | Destination and date, a small credited destination image, a short briefing drawn from today's plan, **Begin today's journey**. | Ordered stops, known schedule constraints and Map / List. |
| **On the road** | Next scheduled feasible stop, **Directions**, **Mark visited**, and one Aarohi suggestion when a meaningful conflict exists. | Stop progress, Map / List, nearby essentials and trip tools. Keep unscheduled stops visible with their reason. |
| **At a place** | The selected place, one **Look for this** detail, **Read the story**, and **Mark visited**. Offer Listen only where supported. | Context-linked sources and place details. A successful visit shows a stamp confirmation if eligible, plus **Add to Safarnama**. |
| **Evening** | A journal-style **Your day in Jaipur** page with counts from confirmed visits, linked stamps and saved memories. **Open today's Safarnama**. | A selection of user-chosen photos or a text-led page, **View stamps**, and **Preview tomorrow** when another trip day exists. |

**Moment selection.** Before the traveller begins the current day, show Morning. After they begin, show On the road. Opening a place or accepting an arrival suggestion opens At a place, and Back restores the prior view. Once visits are complete or the traveller opens the recap, show Evening. All views can be revisited manually. Browsing a past or future day uses its saved or planned data and suppresses prompts that apply only to the current day. Derive day boundaries in the destination's local time and preserve the selected day on return. A fresh foreground location fix may offer **You're near [place]** once for that stop. Leave the current view in place until the traveller opens it. Keep manual use available with stale, denied or unavailable location. Current tracking pauses outside Aaroh.

##### Deliver 4C in three passes

1. **Today and the visit loop.** Adapt the existing trip-companion route, foreground tracking, day picker, stops, nearby search and map. Add the four moment layouts and a text-first list equal to the map. Show Directions and Mark visited on the next stop. A visit save, an eligible manual Passport stamp and a journal entry have separate outcomes. Show each only after it succeeds. If stamping fails, offer Retry stamp while keeping the visit recorded. Use one stored visit per trip, day and stop, and keep repeat taps from creating duplicate stamps. Link to an existing account verification flow where available. Label manual stamps and verified check-ins distinctly. Keep Potli and the expense ledger in Trip tools with their existing account and platform availability.
2. **Aarohi's living itinerary and Cultural Lens.** Reuse daySchedule, stop conflicts, lock rules and route previews. Start with observed schedule conflicts and a traveller's explicit time or status update. Use the active day, confirmed visits, upcoming commitments, locked stops, preferences, budget and optional fresh foreground location. Show at most one actionable card at a time. Name the cause and show what the proposal changes, which stops stay, and any supported differences in time, travel or cost. Use **Preview changes** and **Keep original**. Preview through the existing review flow and apply only on approval against the current plan revision. Protect visited and locked stops, recheck feasibility and surface stale edits without overwriting them. Where estimates are missing, explain the uncertainty and link to Edit stops. Use same-day adjustments in the first build. A move to tomorrow needs validated changes to both days and a single consistent apply operation. Dismissal lasts until the underlying situation changes. Reuse sourced place details and stories for Cultural Lens. Start with a highlighted detail, short explanation and source, with a plain place-details fallback where coverage is missing. Ground local customs and visitor guidance in available sources and keep unknowns visible.
3. **Safarnama and the trip Passport.** Start a memory from the stop with its place, visit date and trip prefilled. Offer a short note or a deliberately selected photo. Preserve edits and return to the same day. Build a day-by-day recap from confirmed visits, saved notes, chosen photos and stamps linked to this trip. Label any optional assembled text as an editable draft. Provide a preview before sharing through a supported export. Keep planned stops, visited stops and unrecorded days distinct. Never add a personal claim, feeling or visit from the itinerary alone. The trip Passport shows collectible stamps with original or licensed art, place or experience name, date and verification state. Design for heritage, food, crafts and local culture families. Ship the existing visit stamps first. Keep links between journal pages and stamps when they share a reliable trip/day/stop association. Older entries and unassigned stamps stay available in the full collection. Phase 5B still owns the cross-trip library in You.

**Example of a contextual suggestion.** After the traveller reports leaving Amber Fort late, Aarohi explains which remaining visit now conflicts with a known closing time. If the schedule still fits City Palace, keep it in the preview and flag the conflicting stop as unscheduled. Show **Preview changes** and **Keep original** together. Only display a time saving when the revised schedule supports it.

##### Additional differentiators and when they fit

| Idea | Where it appears | Condition to enable it |
|---|---|---|
| **A small detour** | In Companion's Explore section, show up to two relevant ideas with “why this fits” and **Save for later** or **Preview detour**. | Use source-backed catalog suggestions. Check remaining time, distance, recorded preferences and estimated cost where known. Label unknown hours and prices. Preserve the original plan until the traveller applies a preview. Start with curated nearby picks, and enable time-safe insertion when travel and schedule data support it. |
| **Cultural quests** | In the trip Passport, offer an optional collection, such as Jaipur craft traditions, regional dishes or architecture details. | Define a small reviewed collection before showing it. A suggested stop, GPS proximity and verified presence alone do not complete an experience. Use the traveller's explicit confirmation or saved reflection and label self-recorded discoveries. Give collections a visual identity without points, leaderboards or streaks. |

**Acceptance walkthrough.** Use a three-day Jaipur plan. Open Companion from My Trips, begin the current day and switch between Map and List. Open directions, then simulate a timing conflict and preview a suggestion. Keep the original, reopen a proposal and confirm the change only after review. Open a sourced Cultural Lens card, record an eligible visit, save a memory and review the linked stamp and entry in the evening recap. Reopen the trip after restart and confirm the completed visits, chosen photos and linked stamps reconcile. Repeat with denied or stale location, no cultural source, an unlinked stop, an unavailable estimate, a failed stamp write and an older local journal entry. Check that viewing or dismissing anything creates no visit. Existing entries remain readable and the recap contains only confirmed or user-authored facts. Native checks cover foreground/background transitions, keyboard, safe areas, TalkBack and restart.

**Phase boundary.** The three passes are checkpoints within 4C. 4A and the core 4B mockups still govern trip creation and itinerary editing. Use the 4C visual table as the composition guide for the four Companion moments, suggestion preview, Passport stamp and journal page.

### Phase 5 · Tools, personal library and final consistency

- [ ] **5A · Medium · Utility screens.** Complete Tools, (tabs)/translate, listings, weather and offline. Apply Nearby regression case. Collapse translator provider and pair errors into one actionable notice. Keep typed input and bundled phrases accessible when voice or network fails. Show city search before forecast details, freshness beside data, and rerouting only for a usable trip. Replace offline testing instructions with saved region, contents, updated time and removal. **Pass** city search without location, filter reset, pair swap, microphone denial, missing weather values, offline phrases and truthful platform limits.
- [ ] **5B · Medium · Personal collection.** (tabs)/profile, passport, wishlist, feature/safarnama and feature/suvidha. Replace guest configuration copy and oversized avatar with a concise account row and library actions. Keep manual stamps distinct from verified visits and badges. Use Safarnama's photo-led empty view as a reference. Preserve dated notes, search, photo consent, sharing, web export and confirmed deletion. Make Suvidha a real settings screen with switches and immediate feedback. **Pass** guest saves, restart, denied photo access, text-only entry, large type, reduced motion and account switching.
- [ ] **5C · Low · Account and help.** (auth)/_layout, login, register, sso-callback, guide-selector, diagnostics and credits. Remove visible Clerk setup steps, configuration names, test event buttons and service readiness panels from production. Keep account recovery, consent control, safe retry and guest continuation. Give callback failure an exit. Guide selection should reflect available guides, without an expression test console. Keep licence links. **Pass** unavailable sign-in, cancel, protected return, guest continuation and persisted consent.
- [ ] **5D · Medium · Feature pages and full review.** Replace showcase and feature/[id] phase codes, source IDs, roadmap benefits and development limits with the searchable directory, real screen links and graceful unknown-ID fallback. Redesign wardrobe and try-on around a prominent garment illustration with labelled colour, pattern and size controls. Preserve fictional-image disclosure. Audit every SHOWCASE ID, including platform and launch metadata, for exposed internal copy. Reserve unsupported features as specified below. Run the complete acceptance matrix. **Pass** every enabled feature has a reachable home and a working exit. Record every unresolved native or provider check separately.

## Common verification gate

- Run from repository root — `npm run test --workspace frontend`, `npm run typecheck --workspace frontend`, `npm run lint --workspace frontend` and `npm run build --workspace frontend`. Add focused tests for new behaviour. Review existing browser assertions and update obsolete copy selectors with accessible task-based assertions. Retain safety, source, ownership and persistence checks.
- Use a fresh export. Capture before and after for touched screens under apps/frontend/evidence/UX02/<batch>/<route>-<width>-<state>-before.png and -after.png. For new surfaces record the old entry path. Redact personal content. Compare at 390 × 844 plus 320 dp narrow and 412 dp wide. Check 360 dp Android, doubled text, keyboard open, offline, denied permissions, long names, missing images, empty and populated lists, stale data, guest and signed-in states where applicable. Smoke test existing wide web layouts.
- Inspect scroll ends, dialogs, filters, date pickers, notifications inside the app, permission rationale, tooltips, bottom sheets, floating guide, share/export, full-screen playback, safe areas and Back. No obscured targets, fixed-width clipping, inaccessible horizontal-only choices, duplicate errors, dead ends, alternating themes or engineering labels. Scan rendered output and source for the copy examples including interpolated failures. Review matches manually.
- At 5D enumerate app/**/*.tsx routes and constants/showcase.ts again, including additions. Maintain one row per route or variant with owner batch, entry path, successful state, failure state, screenshot pair, platform, status and blocker. Re-run all three screenshot regressions and the tour on the final controls. Verify native app launch, deep links, Android hardware Back, TalkBack, keyboard, background/resume, gesture insets and storage on an Android build. Browser evidence alone cannot close native acceptance.
- Before Play distribution separately verify package identity, versioning, signing, release API and auth redirects, permission declarations, privacy and account deletion paths, release bundle and internal-track testing. No build upload or release is authorized by this sheet.

## Embedded screen inventory

Each row is a design target in reading order. Routes are relative to apps/frontend/app. “UI” means source exists. “Limited” signals a dependency or platform gap. “Preview” indicates a bounded experience. “Proposed” requires UI work. Confirm current capability before enabling any action. Priority and readiness are independent.

**5** persistent or first viewport · **4** prominent hub entry · **3** contextual control · **2** detail or setting · **1** reserved only. The final column defines the optional guided action. For unavailable capabilities document the interaction and omit the prompt. For signed-in actions restore context after sign-in.

### Launch

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Welcome | 5 | UI | `index → welcome` | Aarohi • BackdropVideo with still fallback • Get started • Guest • Sign in • Suvidha | Choose Get started |
| Feature walkthrough | 5 | Proposed | `welcome` | IntroPager • position dots • Next • Back • Skip | Advance a slide |
| Guided tour | 4 | Proposed | `shared overlay` | TourAnchor • spotlight • TourPrompt • Skip step • End tour | Open the highlighted screen |

### Home

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Home | 5 | UI | `(tabs)/index` | AppHeader • GlassSearch • PlannerBanner or next stop • Ask Bharat • GetStartedCard • FeaturedDestinations • FestivalSection • PopularFoods • HistorySection | Open search |
| Get started | 5 | Proposed | `Home → checklist` | ProgressBar • four task rows • Resume • Hide | Open an unfinished task |
| Search India | 5 | UI | `search` | Query • grouped places, dishes and festivals • no matches • retry | Enter a place and open a result |
| Ask Bharat | 4 | Preview | `ask-bharat` | Reviewed English Teej and Kalbelia prompts • answer • citations • conflicting dates or unknown | Open a source |

### Explore

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Explore | 5 | UI | `(tabs)/explore` | Search • map/list • region cards • culture categories • feature guide | Choose a region |
| States & territories | 5 | UI | `states → state` | StateCard • region filter • paged sights • plan this state | Select a state |
| India map | 4 | UI | `map` | IndiaMap • StateShape • search • selected state sheet • list alternative | Select a state on the map |
| Place details | 5 | UI | `States → destination/[id]` | PlaceCarousel • facts • SavePlaceButton • Plan • directions • stamp • open guide | Save a place |
| Local guide | 4 | UI | `Place → place-hub` | Story • food • nearby sights • history and festivals • Sthanik Gyaan | Open nearby sights |
| Sthanik Gyaan | 4 | Limited | `Place → place-hub` | Place name • food and customs prompts • AI answer • retry • no resident claims | Select a local question |
| Read or listen | 3 | Limited | `Place → story` | StoryCard • narration • sources • play/stop • TranslateAction • text fallback | Start narration or read the source |
| On-site compass | 3 | Limited | `Place → place-view` | Distance • bearing • foreground location • external directions | Open directions |
| Identify a monument | 3 | Proposed | `Place → photo lookup` | Consent • camera or gallery • review photo • uncertain matches • confirm place • manual search. Recognition endpoint needs a model. Live AR stays gated | Choose manual lookup |
| Regional food | 4 | UI | `(tabs)/food` | Search • state and diet filters • dish cards • nearby restaurants shortcut | Apply a diet filter |
| Dish & recipe | 3 | Limited | `Food → food/[id]` | Dish origin • ingredients • portions where supported • cooking steps • missing recipe state | Expand ingredients |
| Festival calendar | 4 | UI | `(tabs)/festivals` | Month picker • state • festival cards • reminders | Change month |
| Festival guide | 3 | Limited | `Calendar → festival/[id]` | Traditions • seasonal versus verified dates • add reminder • plan around event only for confirmed dates | Read date details |
| A Journey Through Time | 4 | UI | `(tabs)/history` | Period filters • event timeline • comparison entry | Choose an era |
| Historical event | 3 | UI | `Timeline → history/[id]` | Date • narrative • sources where available • related places | Open a related place |
| Then & now | 3 | Preview | `History → monument-time` | Taj photographs • dated captions • comparison slider and buttons • attribution | Move comparison slider |
| Threads of India | 3 | Preview | `Culture → feature/wardrobe` | Illustrated garment picker • colour • pattern • size concept | Change a pattern |
| Traditional attire preview | 3 | Preview | `Wardrobe → feature/try-on` | City • fictional illustration if supported • static fallback • reserve 3D and live fitting for later | Choose a garment |
| India in motion | 3 | Preview | `Culture → cinema` | Licensed photo motion • pause • next • credits | Pause the gallery |
| Landmark films | 1 | Limited | `Cinema → videos` | Video list • player • captions • unavailable state. No generated film promise | Open an available title |
| Karigar Connect | 3 | Proposed | `Culture → feature/karigar` | Region • craft • reviewed workshop • session • contact artisan. No checkout | Filter workshops |
| Dharohar Sevak | 3 | Proposed | `Place → feature/dharohar` | Approved project • partner • dated conservation updates • no donations | Read a project update |

### Trips

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| My Trips | 5 | UI | `(tabs)/my-trips · trips · (tabs)/ai-plan` | New trip • active map • resume draft • saved and past trips • account state | Open trip preferences |
| Plan a trip | 5 | UI | `state-selector → trip-preferences` | PlanningDesk • Route and TripCalendar • Budget and party • group/per-person INR • BudgetSplit targets • Style photo presets and custom preferences • Review • generate | Pick travel dates |
| Plan with Aarohi | 4 | Limited | `Trips → plan-with-aarohi` | Free text • follow-up • per-person or total budget • editable preference handoff | Review parsed details |
| Tirtha Yatra | 3 | Proposed | `Preferences → feature/tirtha` | Pilgrimage switch • Amritsar pilot • mobility • rest • source guidance • unsupported circuit state | Read supported route |
| Day-by-day itinerary | 5 | Limited | `Plan → itinerary` | Progress • stop waiting • retry • Start trip • Trip tools • save • DayTimeline • place links • festival overlap • DayRouteEditor • visiting conflicts • category, group and individual estimates | Switch days |
| Edit with chat | 3 | Limited | `Itinerary → trip-chat` | Change request • revision • cost and day comparison • over-cap revision prompt • confirm • history | Review a change |
| Route order | 3 | Limited | `Itinerary → route-order` | City search • stop list • move up/down • optimize distance • undo • web-only saving | Move a stop |
| Rain alternatives | 3 | Limited | `Itinerary → rain-plan` | Forecast time • affected stops • alternatives • review before applying | Inspect an alternative |
| Potli AI | 4 | Limited | `Saved trip → packing-list/[tripId]` | Sign-in and saved trip required • weather and customs • grouped checklist • progress | Tick a packed item |
| Expense tracker | 4 | Limited | `Itinerary → budget` | Plan estimate versus actual expenses • amount • category • ledger • edit and delete • web-only saving | Open add expense |
| Trip Companion | 5 | Limited | `My Trips / Itinerary → trip-companion` | Today by journey moment • Map and List • next stop • Aarohi suggestions • Cultural Lens • Explore • Safarnama • trip Passport | Open the next stop |

### Tools

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| Travel tools | 5 | Proposed | `(tabs)/tools` | Translate • Nearby • Weather • language shortcuts • downloads • trip utilities | Open Translate |
| Translate | 5 | Limited | `(tabs)/translate` | LanguageBar • LanguagePickerModal • swap • text • VoiceInputPanel • ResultPanel • copy • listen • save • supported pairs only | Swap languages |
| Pocket phrasebook | 4 | UI | `Translate → (tabs)/translate` | QuickPhrasesSection • bundled phrases • SavedPhrasesSection for accounts | Choose a quick phrase |
| Nearby stays & food | 5 | Limited | `listings` | City or trip context • hotels / restaurants • results • attribution • directions • unknown prices omitted • no booking | Switch to restaurants |
| Nearby essentials | 4 | Limited | `Nearby → trip-companion` | Location or stop • service types • map pins • list • distance • directions | Choose a service type |
| Weather | 4 | Limited | `weather` | City • seven-day forecast • cloud and rain • refresh time • rain alternatives | Choose a city |
| Offline regions | 3 | Limited | `offline` | Text pack list • download • search • remove • browser snapshots only until native storage verified | Inspect pack contents |
| Suraksha Shield | 4 | Proposed | `Nearby → feature/suraksha` | Reviewed local reports • coverage time • consented account report • pending moderation • no dispatch or guaranteed alerts | Read coverage limits |
| Listing reliability | 2 | Proposed | `Nearby → source sheet` | Source • freshness • evidence gaps • report issue • suppress unsupported rankings | Inspect a source |

### You

| Screen | Weight | Scope | Entry or route | Components in order | Guided action |
|---|---|---|---|---|---|
| You | 5 | UI | `(tabs)/profile` | Account • library • reminders • preferences • help • privacy | Open Cultural Passport |
| Wishlist | 4 | UI | `wishlist` | Device saves • place cards • remove • empty Explore link | Reopen a saved place |
| Cultural Passport | 4 | Limited | `Companion → Passport · passport` | ManualPassport • state counts • PassportAlbum • verified visits and badges separate • memories | Open stamp album |
| Record a visit | 3 | Limited | `Place → passport` | Manual device stamp • CheckInButton for account GPS verification • eligibility and denial feedback | Inspect stamp options |
| Safarnama | 4 | Limited | `Companion → Journal · Passport → feature/safarnama` | Dated notes • trip/stop • up to three photos • search • edit • confirm delete • local narrative • share • web print/PDF | Open a new note |
| Festival reminders | 3 | Limited | `reminders` | Account list • festival link • remove • saved state distinct from push delivery | Open reminder details |
| Choose a guide | 2 | UI | `guide-selector` | GuideAvatar • guide choices • preview • select • GuideCompanion | Preview a guide |
| Suvidha | 4 | Limited | `feature/suvidha` | Larger text • reduced motion • relaxed pace • supported screens only | Toggle larger text |
| App language | 2 | Proposed | `feature/localization` | Reviewed locales • preview • apply • English fallback • separate from translation | Preview available language |
| Account access | 3 | Limited | `(auth)/login · (auth)/register · sso-callback` | Guest • registration • sign-in • verification • SSO return • sign out • reserve deletion and privacy controls | View sign-in options |
| Diagnostics & privacy | 2 | UI | `diagnostics` | Analytics choice • service status • retry • privacy help | Review analytics preference |
| Photo credits | 2 | UI | `credits` | Asset list • creator • licence • source | Open attribution |
| Feature guide | 3 | Proposed | `showcase → feature/[id]` | Search all enabled features • jump to screen • replay help • previews clearly separated | Choose a feature |
| Membership & rewards | 1 | Proposed | `feature/membership` | Benefits • terms • entitlements • restore • no purchase until billing ready | Review terms |
| Content corrections | 1 | Proposed | `Detail → report issue` | Source • correction form • consent • moderation status • editorial CMS stays internal | Open correction form |
