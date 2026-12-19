# D02 · Unified Place Hub

The destination page and Place Hub share the same place view. Open a catalog result and select **Explore around this place** to start on **Nearby**. Select a stop to open its overview, then use Back to return to the same Nearby tab. **See distance and direction** opens the existing compass and asks for location only when the traveller selects **Use my location**.

## Entry points

| Route | Parameters |
| --- | --- |
| `/destination/[id]` | Catalog UUID in the path. Optional `date` and `tab`. |
| `/place-hub` | Prefer `id` or `placeId`. Existing `city`, `place`, `destination`, `date` and `tab` parameters still work. |
| `/place-view` | Catalog UUID in `id`, or the existing place and locality context. Back returns to the launching screen or the resolved Hub. |

The legacy `explore` and `story` tabs open **Nearby** and **Stories**. Links to `food`, `chat` and `wear` open their existing experiences. Name-only links resolve exact catalog names in the supplied locality. If only partial matches exist or more than one exact match remains, the traveller chooses a catalog record.

## Data and actions

- Visit facts and history use the catalog. Hours and ticket prices are listed when available. The Taj Mahal entry also cites Uttar Pradesh Tourism for its night-view duration and gate transport guidance. Other places show unavailable duration and recommend checking access with the venue.
- Nearby distances come from the catalog's coordinate-based endpoint. When it returns no stops or the place has no coordinates, the Hub can show results from the same city or state and labels that scope. Maps, restaurant and overnight stay actions open the existing routes.
- **Save place** uses the same device wishlist ID in destination details and Place Hub. **Add to trip** opens the existing planner with the place in **Travel style → Interests & trip needs → Must visit**. Repeating the action keeps a single entry. A draft for another destination or a full Must visit field requires a traveller edit in Trips. Generated and saved itineraries are edited in the existing planner workflow.
- Stories, seasonal festival records, regional dishes and attire use the existing Hub service. Site-specific AI stories require matching catalog identity and grounding. Local chat verifies the location against the catalog, preserves the question on failure and uses the existing chat service. Ask Bharat remains the separately labelled reviewed experience.
- Download an offline region in the existing web tool. If a catalog ID appears in that region and the live request fails, the Hub can display its saved description and source. **Retry live details** restores the online view when the API is reachable. Offline packs cover text available while Aaroh is running.
- Passport uses the existing manual and account-based GPS check-ins. They keep their respective verification rules.

## Focused regression checks

Run from `apps/frontend`.

```sh
node -r ts-node/register/transpile-only --test components/place/placeContext.test.ts
```

For browser verification, open a catalog result, a direct link, a same-name place with two different cities, and an itinerary stop. Check Back after a nearby stop, unavailable hours, an offline pack followed by retry, and repeated Save or Add to trip. Exercise 320 px mobile and desktop, keyboard activation, and the compass with permission denied.
