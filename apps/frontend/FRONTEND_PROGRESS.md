
## F01 · 2026-12-17 · Implemented · Git subject “F01 Refresh Discover India”

Refresh Discover India
Search and grouped links come first on a warm background. Photo journeys follow.

Walkthrough — Explore → States & regions or enter two letters and choose Search

Frontend tests passed. Catalogue results require the API.

Files — app/(tabs)/explore.tsx,components/home/ExploreEditorial.tsx

Professor update — Discover India now puts search and travel categories above the photo gallery.

## F02 · 2026-12-17 · Implemented · Git subject “F02 Surface Ask Bharat in Home and trip tools”

Surface Ask Bharat in Home and trip tools
A labelled Home card gives sample subjects. Explore explains the pilot scope.

Walkthrough — Home → Ask Bharat → choose a question

Frontend tests passed. English Rajasthan pilot only. Live answers untested.

Files — app/(tabs)/explore.tsx,app/(tabs)/index.tsx,app/itinerary.tsx

Professor update — Ask Bharat is now on Home and in Trip tools, with examples of questions it supports.

## F03 · 2026-12-17 · Implemented · Git subject “F03 Open Sthanik Gyaan from place details”

Open Sthanik Gyaan from place details
The chat tab sits beside Nearby. The place shortcut keeps city and destination context.

Walkthrough — Explore → States & regions → select a place → Sthanik Gyaan

Frontend tests passed. AI replies need a connected service.

Files — app/destination/[id].tsx,app/place-hub.tsx,constants/showcase.ts

Professor update — Sthanik Gyaan opens directly from a place so travellers can ask about that location.

## F04 · 2026-12-17 · Implemented · Git subject “F04 Show Potli AI before saving”

Show Potli AI before saving
Unsaved trips explain how to unlock packing. Saved trips link to their checklist.

Walkthrough — My Trips → open itinerary → save trip → Potli AI

Frontend tests passed. Account and generation service required to verify packing.

Files — app/itinerary.tsx,constants/showcase.ts

Professor update — Potli AI is visible before saving a trip and opens the packing list on saved trips.

## F05 · 2026-12-17 · Implemented · Git subject “F05 Link stays and food to each trip day”

Link stays and food to each trip day
Both itinerary and Trip Companion open the right listings filter for the selected city.

Walkthrough — Itinerary → pick a day → Nearby stays or Nearby food

Frontend tests passed. Live listings depend on geocoding and provider availability.

Files — app/(tabs)/explore.tsx,app/itinerary.tsx,app/trip-companion.tsx

Professor update — Each trip day now has separate shortcuts for stays and food in that city.

## F06 · 2026-12-17 · Implemented · Git subject “F06 Connect GPS check-ins to the Cultural Passport”

Connect GPS check-ins to the Cultural Passport
Visits explains manual records and GPS verification. Mapped destinations now offer both controls.

Walkthrough — Profile → Cultural Passport → Visits → Find a place → open a mapped destination

Frontend tests passed. GPS permission and server verification require a signed-in device.

Files — app/destination/[id].tsx,app/passport.tsx

Professor update — The Cultural Passport explains both visit options and links to places for GPS check-in.

## F07 · 2026-12-17 · Implemented · Git subject “F07 Translate selected answers and stories”

Translate selected answers and stories
Translate opens with editable text and discloses the input limit. Explore also links to the translator.

Walkthrough — State stories → Translate this text → select language → Translate

Frontend tests passed. Service and speech results untested. Text stays out of the route URL.

Files — components/common/TranslateAction.tsx,app/(tabs)/explore.tsx,app/(tabs)/translate.tsx,app/ask-bharat.tsx,app/place-hub.tsx,app/story.tsx

Professor update — Stories, Ask Bharat and local chat now let travellers send text to Translate without retyping.

## F08 · 2026-12-17 · Implemented · Git subject “F08 Connect the cultural calendar to reminders”

Connect the cultural calendar to reminders
The calendar links directly to saved reminders and explains delivery. Removed the unused sample festival list.

Walkthrough — Explore → Festivals & calendar → month → festival → save reminder

Frontend tests passed. Account storage requires sign-in. Push delivery is unavailable.

Files — app/(tabs)/explore.tsx,app/(tabs)/festivals.tsx,types/festival.ts

Professor update — The cultural calendar now shows where to find saved reminders and explains that there are no push alerts.

## F09 · 2026-12-17 · Implemented · Git subject “F09 Extend Suvidha text sizing and device preferences”

Extend Suvidha text sizing and device preferences
Profile links to accessibility preferences. Larger type and line spacing now reach nine screens. Native settings use device storage.

Walkthrough — Profile → Suvidha → Larger text → Explore

Frontend tests passed. Native restart and screen-reader testing pending.

Files — components/common/ReadableText.tsx,app/(tabs)/explore.tsx,app/(tabs)/festivals.tsx,app/(tabs)/food.tsx,app/(tabs)/history.tsx,app/(tabs)/index.tsx,app/(tabs)/profile.tsx,app/(tabs)/translate.tsx,app/itinerary.tsx,app/trip-preferences.tsx,components/previews/Suvidha.tsx,stores/suvidhaStore.ts

Professor update — Suvidha is easier to find and larger text now reaches Home, Explore and trip planning.

## F10 · 2026-12-17 · Implemented · Git subject “F10 Connect traditional attire previews and city illustrations”

Connect traditional attire previews and city illustrations
The wardrobe links to city outfits. The Attire tab links back and prevents concurrent generation requests.

Walkthrough — Explore → Traditional attire → select a garment → enter city → Browse outfits by city

Frontend tests passed. Static preview only. External image generation unverified. No camera or fit simulation.

Files — app/(tabs)/explore.tsx,app/feature/[id].tsx,app/place-hub.tsx,constants/showcase.ts

Professor update — The wardrobe connects garment colours and patterns with city-based outfit illustrations. Live camera fitting is unavailable.

## F11 · 2026-12-17 · Implemented · Git subject “F11 Place A Journey Through Time in Explore and History”

Place A Journey Through Time in Explore and History
History now introduces the Taj Mahal photo comparison before the era filters. The timeline remains available.

Walkthrough — Explore → A Journey Through Time → Compare photographs → move the slider

Frontend tests passed. Historical event records depend on the API.

Files — app/(tabs)/explore.tsx,app/(tabs)/history.tsx,app/monument-time.tsx

Professor update — The history timeline now links directly to a comparison of two Taj Mahal photographs.

## F12 · 2026-12-17 · Implemented · Git subject “F12 Remove retired time travel showcase entry”

Remove retired time travel showcase entry
The duplicate showcase entry is gone. The monument link now leads through History.

Walkthrough — Showcase → monument companion → History → photo comparison

Frontend tests passed. Checked the catalogue for the retired ID.

Files — constants/showcase.ts

Professor update — The duplicate Kaal Darshan listing is removed. The historical photo comparison remains accessible through History.

## F13 · 2026-12-17 · Implemented · Git subject “F13 Share editorial headers and planner typography”

Share editorial headers and planner typography
Food, calendar, History and Journey screens share cream headers. Trip preferences use the common font family.

Walkthrough — Explore → Food & recipes → back → Festivals & calendar → History via A Journey Through Time

Frontend tests passed. Dark content panels retained. Device rendering pending.

Files — app/(tabs)/_layout.tsx,app/(tabs)/festivals.tsx,app/(tabs)/food.tsx,app/(tabs)/history.tsx,app/trip-preferences.tsx,components/common/JourneyScreen.tsx,constants/editorialStyles.ts,constants/showcase.ts

Professor update — Food, festivals and history now share a consistent heading design and trip planning uses the same fonts.
