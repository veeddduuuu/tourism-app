# D01 · Explore feed

Open **Explore** at `/explore`. Use the location control to choose a catalog city, reopen a recent city, use Near me or return to All India. The GPS prompt runs on demand. A manually chosen city remains the starting point until cleared. Explore uses a city centre for manual distances and keeps a GPS fix in memory for the current visit.

| View | What it shows |
| --- | --- |
| For you | A daily photograph, local stories, catalog places and dishes, and a mix of other available formats |
| Nearby | Places in distance order, with a radius, numbered map and the same results available as a list |
| Weekend | Local dates, a travel radius and catalog outing ideas. Distances are straight-line and visiting details need checking |
| India | State and regional filters, national rotation and discoveries beyond familiar interests |

Today and Date range use India Standard Time. A dated card must overlap the selected window. Evergreen places and dishes remain browseable. The Events shortcut opens the existing festival guides, whose catalog dates are month-level. Map, States, Ask Bharat and the searchable More directory remain reachable even when ranking omits their content.

## Candidate sources

| Format | Evidence and action |
| --- | --- |
| Daily discovery | Catalog place and existing destination ID. Opens the place. Bundled editorial photographs carry visible credit and a source link |
| Happening nearby | Requires a sourced, dated occurrence with explicit scope. The baseline festival API supplies month-level guides, so this format stays absent until it has verified occurrences |
| Then and now | Opens the existing Taj photograph comparison |
| India in 60 seconds | Opens the existing video player for a curated film with captions, credit, licence and a duration of at most 60 seconds |
| Local knowledge | Expands a local catalog story and its source, with a link to the place guide |
| Taste | Opens the real catalog dish or recipe |
| Ask Bharat | Opens the existing reviewed Teej question in its Jaipur context |
| From your saves | Reopens a place by its existing device wishlist ID |
| Weekend escape | Expands a coordinate-backed catalog outing idea and opens its place |
| Threads | Opens the existing Banarasi garment preview |
| Passport | Opens the Badges section for the signed-in account’s valid, unfinished challenge |
| Travel memories | Opens an existing private entry in Safarnama. Feed display is opt-in and carries no note, location or photo |

The Pune cover is *Front view of Shaniwar Wada illuminated* by DesiBoy101, displayed with a responsive crop. [Photo and author](https://commons.wikimedia.org/wiki/File:Front_view_of_Shaniwar_Wada_illuminated.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Ranking and persistence

Eligibility checks scope, distance, date overlap, availability, hidden suggestions, manual feedback and duplicate place IDs. The weighted signals are location 25, timing and season 20, interests 15, saves and interactions 15, trip context 10, freshness 10 and unfamiliar discovery 5. Ranking normalizes the signals available for each candidate. The daily cover rotates on the India date, and the remaining feed uses a stable daily tie-break. Refresh suggestions deliberately starts a new order. Load more extends the current ranked set. Explore keeps its order, filter state and scroll position during detail visits.

The device wishlist remains the source of truth for Save and Undo. Already visited creates a manual Passport record and allows undo. Feed preferences persist per device guest or signed-in account and reset independently of wishlist entries, Passport records and Safarnama. Private entries are excluded from national discovery. Explore leaves permission settings, trip records and destination routes under their existing owners.

## Checks

Run the D01 unit tests from `apps/frontend`.

```sh
node -r ts-node/register/transpile-only lib/explore/feed.test.ts
```

Run Chromium against the web export configured with an API containing Pune and Jaipur catalog records.

```sh
DEMO_WEB_URL=http://127.0.0.1:4303 \
CHROMIUM_PATH=/usr/bin/chromium \
PLAYWRIGHT_MODULE_PATH=/path/to/playwright-core \
node scripts/d01-explore-acceptance.mjs
```

Set `D01_EVIDENCE` to collect screenshots outside the commit. The standalone runner uses real catalog routes and covers guest browsing, location permissions, destination Back, saved places, feedback and responsive controls. Android permission recovery and real signed-in Passport coverage require their respective device and account. The separate `LINK-D01-*` tasks continue to own release-level integration with later discovery phases.
