# Backend operations

Reviewed feeds are private operator-controlled JSON arrays matching the corresponding schemas in src/services/reviewed.ts. Publish atomically after independent human review. Use UTC timestamps. Unset, unreadable or malformed feeds produce 503. Never place feeds under the web root.

## Suraksha

Enable only after consent, moderation staffing and retention review. POST /api/suraksha/reports requires sign-in, consent true, lat, lng and kind. Redis pending keys suraksha:pending:<id> expire after six hours. Moderators verify each report privately, discard rejected keys, and publish only approved records with original account identifier and observation time plus approved, reviewedAt and expiresAt to SURAKSHA_REPORTS_FILE. Purge expired records and protect location and account data from logs and backups. POST /api/suraksha/nearby accepts lat and lng and exposes categories only after three different accounts within 500 m of the query over six hours. No push, emergency response or official fare service.

## Dharohar

GET /api/dharohar/:placeId reads DHAROHAR_PROJECTS_FILE. Verify partner authority, catalog place UUID and each source before publishing a conservation record. Only updates published by review time are shown. No financial or adoption actions.

## Karigar

GET /api/karigar/workshops?city=...&craft=... filters KARIGAR_WORKSHOPS_FILE. Obtain permission to publish artisan details and verify the inquiry URL. Future sessions are leads only. Seat inventory, checkout, payouts, refunds and certification require partner integration.

## Tirth Yatra

POST /api/ai/trip/plan with destination Amritsar and preferences.pilgrimage set to amritsar. Use existing constraints.accessibility for mobility needs. The separate pilgrimage field cites [SGPC guidance, p. 27](https://sgpc.net/storage/2025/06/Sikh-Rehat-Maryada-English-n.pdf#page=27). This pilot provides visit logistics only. Respect all traditions and avoid inferring beliefs. No prediction of holy dates, access or crowd levels.

## Photo privacy

POST /api/ai/monument requires city, consent true and jpeg (raw base64, max 2.8M characters). The client must request camera and third-party processing consent, strip metadata and avoid identifiable people. The server checks JPEG markers and rejects EXIF, forwards to OpenRouter when OPENROUTER_API_KEY is configured (Qwen4 by default, overridable via OPENROUTER_VISION_MODEL) and does not store photos. Review provider retention terms before enabling. Model scores are uncalibrated. Ask for confirmation before opening /api/places/:id or offer manual search on unknown.

## Photo try-on

The attire catalog uses bundled photographs and garment illustrations. Photo try-on requires sign-in, upload consent, `D13_PHOTO_TRY_ON_ENABLED=true`, a reachable `REDIS_URL`, and a funded `OPENROUTER_API_KEY` with the image model available under zero-data-retention routing. See [D13 photo try-on](../../docs/D13_PHOTO_TRY_ON.md).
