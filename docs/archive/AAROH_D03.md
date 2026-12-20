# D03 discovery

- Open `/search` to find places, cities, states and territories, dishes, festivals and catalog history. Submit a search to save it in recent searches on this device. Clear the search field to see the recent list and clear its entries.
- Use **State** to narrow the search. **Festival month** applies to festival results and uses the usual month recorded in the catalog. Confirm the occurrence date with the organiser before travelling.
- Open **Discovery city** to choose any catalog city manually. **Suggest a city near me** requests a position when pressed and offers a nearby catalog city for confirmation. Opening a city result shows its places on the map. The current discovery city is saved through the separate city picker.
- Open `/states`, filter by name, geographic region or capital, then choose a state or territory. Its `/state?name=…` page has searchable, paginated places. **Show on map** carries the place filter.
- Open `/map` and choose a region with the outline or the state list. **Map** and **List** show the same page of results. Choose a pin or **Show pin** to select a place. Every result has an **Open details** action, including places whose coordinates are missing. Returning from detail restores the previous view, selection and page.

Results use the existing public catalog endpoints and detail routes. State-filtered stories are linked to a catalog place in that state. The baseline has no published trails catalog. Trail results and the corresponding cross-phase handoff are tracked by the discovery plan.

## Verification

Run the workspace tests and the D03-specific tests.

```sh
npm test
cd apps/frontend
node -r ts-node/register/transpile-only --test lib/discovery/catalog.test.ts
```

For browser acceptance, serve the Expo web export and the existing backend with a populated catalog. From the repository root, run `node scripts/d03-acceptance.mjs`. It accepts `DEMO_WEB_URL` for the web origin, `D03_API_URL` for a separate API origin including its `/api` prefix, and the usual `PLAYWRIGHT_MODULE_PATH` and `CHROMIUM_PATH` overrides. For screenshots, set `D03_EVIDENCE` to the output directory and run separately with `D03_CAPTURE=before` against the baseline export and `D03_CAPTURE=after` against the updated export.
