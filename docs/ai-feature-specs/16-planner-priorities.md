# Aaroh planner · high-priority feature sheets

## Shared design review

The December screenshots show three competing button widths, options touching labels, detached calendar icons and a full-width footer. The current four-step ticket desk already groups the trip into Route, Budget, Style and Review. Keep that as the single source of editable choices. Use the Indian Travel Almanac palette from ui-revamp.md, Playfair Display (bundled) for headings, Plus Jakarta Sans for controls, parchment background, ivory fields, peacock selections and a single marigold forward action. Use minimum 44-point actions, 16-point inputs, 8-point within-group and 20-point between-group spacing. Keep the keyboard clear of the next action. Wrap long names.

At 880 px and up, pair one task with a right-hand travel ticket or illustration. At phone widths show the task first and keep details collapsible. Verify 320, 390 and 1280 px. Avoid progress percentages, model names, backend errors, roadmap notes, decorative badges and repeated introductions. Give each failure a useful next action. Keep weather uncertainty and price assumptions visible at the decision.

## A · Plan with Aarohi

**Job.** A traveller describes a trip in their own words and answers only missing essentials. The current planner collects useful details but a traveller who already knows their plans has to enter each value separately.

**Flow.** Destination picker → Plan with Aarohi → one message → focused follow-up → editable trip review → existing Plan My Trip. A complete reply can cover multiple fields. Let people correct earlier values or switch to manual setup. Require origin, destination, date range, travellers and total INR spending limit. Optional interests, pace, lodging, transport and personal requests flow to Style. Expose defaults at review. Never generate or save on message send.

**Architecture.** Rate-limit POST /api/ai/trip/brief. Pass current structured facts, India date, latest text and current question to the existing Groq JSON client. Validate an allowlisted partial patch with Zod. Retain prior answers, merge constraints, resolve relative dates in India and normalize per-person amounts. The client chooses the next question using validated facts. Keep the draft in screen memory. Disable duplicate sends. Preserve the message on connectivity or validation failure. Keep provider keys and raw errors server-side.

**Visual review.** A full chat log would push the ticket and composer below the fold. Use Aarohi’s portrait, one question, a short editable text area and an evolving summary. The opening example belongs in the placeholder. Omit agent activity, voice controls and suggested replies that duplicate the form. Reuse the review and edit actions.

**Acceptance.** Exercise a complete request, a partial request followed by a correction, invalid dates, under-minimum budget and retry. Check confirmed facts in the actual planner payload. Back navigation and manual entry remain available.

## B · Adapt a day in Trip Companion

**Job.** A traveller is late, tired or facing rain. Help decide what still fits while protecting recorded visits and pinned stops.

**Flow.** Open a day → Adjust day → preview a delay or a shorter outing → inspect revised times and any overflow → apply or cancel. Allow reset. Use the existing rain alternatives flow when a dated forecast suggests rain. Keep directions, map, visit progress and memories in sync.

**Architecture.** Reuse daySchedule, tripStops and visit keys. Compute changes on the device per trip and date. Apply delays to upcoming stops only. A lighter day defers an unlocked unvisited stop. Preserve the original itinerary and all visit records. Store the temporary adjustment locally and ignore stale stop identities. Keep forecasts tied to their source and date. Handle missing coordinates and empty days.

**Visual review.** The existing companion already has tracking, a map and nearby services. Keep one inline disclosure by the day selector. Use compact before/after times and a single Apply action. Suppress irrelevant weather prompts and automatic interruptions. Avoid extra dashboards and background location requests.

**Acceptance.** Verify delayed stops, a late departure conflict, locked and visited stops, cancel, reset, switching dates, reload and missing forecast. No visit may be created by deferring a stop.

## C · Saved places and Surprise me

**Job.** Start with places already saved or discover a feasible short break without choosing a state first.

**Flow.** Saved places → select stops → choose a coherent destination → route setup with must-visits. Surprise me → origin, duration, group size, total budget and interests → ranked shortlist → trip setup → review. Preserve editable preferences. Provide a way back if no match fits.

**Architecture.** Resolve local wishlist IDs through the current places client. Group by city and use real names within the planner’s 300-character must-visit limit. Never mutate the wishlist. For discovery use a bounded local set of destinations and origin coordinates, distance-based transfer allowances, nights, traveller count and interest matches. Label planning estimates. Use existing forecast data when available and avoid invented availability. Hand off through the same preference state as Aarohi and manual entry.

**Visual review.** Replace a random destination button with a short list of explainable choices. Use an image where available, city name, travel effort and cost on each row. Keep the discovery inputs on a separate view. Use normal place cards for the wishlist and reveal selection on demand. Omit gamification, ratings and fabricated savings.

**Acceptance.** Check an empty wishlist, missing places, multiple selections, mixed cities, no affordable choices, changed party size and correct review data. Test keyboard interaction, narrow screen overflow, error copy and image fallbacks.
