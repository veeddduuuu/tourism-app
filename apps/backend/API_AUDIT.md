# B01 backend audit

20 routers share the API limiter. Catalog, search, festivals, history, videos and offline packs require Neon. Check approved video counts on the deployment database before promising playback. Listings use OSM, not the hotel table. Keep the deterministic critic and existing reviewed Ask Bharat pilot.

- Translation clients use /translation. Preserve legacy Groq /translate while signalling migration. Verify Bhashini config separately from inference.
- Place chat and packing exist. Check evidence, language, saved plan identity and concurrent updates before extending them. Clerk and Groq are external gates.
- Festivals have month granularity only. Never infer event days. Reminder records do not trigger delivery.
- Safety, conservation, workshops and pilgrimage have no dedicated routers. Require reviewed sources before publishing claims. Avoid payment and dispatch promises.
- Camera matching requires an identification source. Outfit previews produce external URLs only. Check Kaal references independently of history.
- Review trip mutation identifiers, provider failure paths and cache bounds. Live DB, Redis and credentialed providers were outside baseline tests.

## B12 cleanup

No Kaal Darshan or monument-time backend routes, migrations, filenames or content were found by git grep and git ls-files. Retain /api/history and catalog media for the independent history experience. Frontend showcase removal belongs to F12.
