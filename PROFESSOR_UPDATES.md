
## Trip planner · 17 December 2026

Travellers can choose their route, budget and travel style, then review the trip before planning. The itinerary shows stops beside a map and lets them change the order or lock a stop. The planner checks simple opening hours and shows the remaining budget. We tested the web flow with a sample Jaipur trip. Live account and native app checks are pending.

- **Setup** Trips → Plan a new trip → destination → Route → Budget → Style → Review → Plan My Trip.
- **Schedule** Itinerary → select a day → Map or Edit stops → select a stop → Apply changes.
- **Costs** Itinerary → Trip details → Budget.
- **Budget changes** Itinerary → Trip tools → Edit this trip with chat. If the rebuild exceeds the cap, the planner asks for a revision.

## UX02 · Phase 1A · 17 December 2026 · Web verified · 55cbb4f

Sir, we’ve made Search and the empty trip screen easier to use. Travellers can retry without retyping and start planning directly. We checked both on mobile and desktop web layouts. Android and signed-in testing are pending.

- Explore → enter Taj Mahal → Search → View place details → Back.
- Open /itinerary without an active plan → Choose trip preferences or Back to saved trips.

## UX02 · Phase 1B · 17 December 2026 · Web verified · 626e984

Sir, Aaroh now has five clear tabs. Travellers can search, resume planning and find translation, weather and nearby places more easily. We tested the web version at phone and desktop sizes. Android and signed-in testing are pending.

- Home → Search India, Plan a trip or Ask Bharat. A valid edited plan can be resumed during the same session.
- Tools → Translate, Pocket phrasebook, Nearby stays & food or Weather.
- You → Cultural Passport or Feature guide → search for packing.

## UX02 · Phase 2A · 17 December 2026 · Web verified · 506175c

Sir, new users can now see a short introduction, skip it or continue as guests. They can resume it later and replay it from their profile. We tested these flows on mobile and desktop web layouts. Android and live sign-in checks are pending.

- First visit → Get started → Next twice → Explore on my own.
- You → Help & about → Replay introduction.

## UX02 · Phase 2B · 17 December 2026 · Completed on web · cd495d6

**Work completed**
Visitors can follow four prompts on the actual app screens or explore independently.
Opening a destination counts once. Skipping a step earns no credit.
The app remembers progress separately for guests and each account on the device.

**UI and navigation** On Home, open Get started → Start tour, or choose Try the tour after the introduction. Follow Home → Search India, Trips → Plan a new trip, Tools → Translate and You → Cultural Passport. Pause and resume from Home. The checklist folds up at 4/4. Use You → Feature guide to restore a hidden checklist, replay the tour or open Help beside a feature.

**Verification** Guest web checks passed for the tour, unavailable shortcut, pause and reload, replay, introduction and navigation. Account separation passed storage tests. Live account switching, Android Back and TalkBack remain unverified. Help is attached to Feature guide entries. In-screen hints remain with their respective later screen batches. No deployment.

**Professor update** Sir, users can now try Search, trip planning, Translate and Cultural Passport through a guided tour. They can pause and return later, and the checklist also tracks features they open on their own. We tested this on the web. Android checks are pending.

## UX02 · Phase 3A · 17 December 2026 · Completed on web · f42143d

**Work completed**

Explore now has a destination photo, culture links and direct Map and List buttons.
Search groups regions, places, dishes and festivals. Visitors can also find a region by its capital.
The map opens immediately and keeps the selected region when switching views. Plan here fills in the destination.

**Walkthrough** Open Explore → search for Rajasthan → Discover Rajasthan → Next places → View place details. Go back twice to check the page, scroll position and search. Then open Explore → Map → List, choose Andaman & Nicobar and switch back to Map. Choose View places or Plan here.

**Verification** Guest browser checks passed for search and return, map and list selection, page changes, offline retry, large text and planner handoff. Signed-in and native Android checks remain pending. No deployment.

**Professor update** Sir, users can now search for a state or its capital, browse places on the map or in a list, and start a trip with their destination already selected. We also checked that going back keeps their search and place in the list. These flows passed on the web.
