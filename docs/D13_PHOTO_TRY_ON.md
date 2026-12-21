# D13 · Photo-based clothing try-on

Start with a single AI-generated outfit preview from a visitor's own photo. Pilot the Cotton Kurta Set and the Kanchipuram Silk Saree. The kurta gives us a simpler case and the saree tests whether the model can preserve a distinctive border and drape. Use an owned or licensed reference photo for each outfit, approved for the intended use. Show the reference alongside the result. Keep textile stories, illustrations, and the fictional traveler preview accessible.

## Model shortlist

| Candidate | Role in the pilot |
|---|---|
| [FASHN Try-On v1.6](https://docs.fashn.ai/api-reference/tryon-v1-6) | First choice for garment fidelity. Takes a person photo and a garment reference. Direct API lists one credit per output. [fal lists $0.075 per generation](https://fal.ai/models/fal-ai/fashn/tryon/v1.6), or $7.50 per 100 at that rate. Confirm direct pricing before choosing a provider. |
| [FLUX 3 Image Klein via OpenRouter](https://openrouter.ai/black-forest-labs/flux-3-image-klein) | Compare a general image editor on the same input pairs. If we only have a textile description, use it in a separately labeled outfit-concept flow where an approximate design is acceptable. |
| [FASHN VTON v1.5](https://github.com/fashn-AI/fashn-vton-1.5) | Apache-licensed self-hosted candidate. Benchmark on a separate GPU worker if usage or data handling warrants managing inference. |

## Proposed flow

1. Open Wardrobe at `/feature/wardrobe`, choose a supported garment, and open **Try on with my photo**. The existing Try-On entry at `/feature/try-on` can link directly to this area.
2. Choose one clear, front-facing photo. Ask for a full-body photo for full outfits. Show the photo and the outfit reference before submission.
3. Explain that generating a preview sends the photo to the inference provider. Ask for consent at generation time. The current local reference-photo consent only covers on-device use.
4. Generate one result. Show progress, actionable photo and provider errors, and an explicit retry. Label the result **AI outfit preview** and let the visitor compare it with the original, remove it, or save it deliberately. This preview cannot predict fit or sizing.

Use a dedicated authenticated photo-generation job alongside the current URL-only concept endpoint. Validate and normalize uploads, strip image metadata, resolve the garment reference on the server from its catalog ID, and limit paid requests per account. Keep photo data out of persistent app storage and logs. Direct FASHN supports base64 inputs and outputs with documented temporary retention, so the app can avoid exposing uploads through public links. [FASHN data retention](https://docs.fashn.ai/api-overview/data-retention-privacy)

## Pilot and release scope

Use the same 12 consented or licensed person-and-garment pairs for both hosted models. Include a range of skin tones and body shapes, plus cropped photos and partially obscured arms. Review whether the person remains recognizable, the garment preserves its silhouette, border and drape, and the preview avoids major artifacts. Record failed requests, elapsed time and cost per usable preview. Offer each garment only after its results pass review, and test invalid photos, quota limits, and provider timeouts in the app.

This design phase covers a static 2D image. Body measurement, licensed GLB assets, and pose-tracked AR remain separate milestones. Source review is complete. Asset rights, sample generations and end-to-end UI verification are pending.

## OpenRouter implementation and activation

D13 uses Gemini 3.1 Flash-Lite Image via OpenRouter at 1K resolution. It generates one preview per request, with a maximum of three attempts per account and ten across the service per UTC day. The app sends a normalized person photo and an approved garment reference in one request. The backend returns one inline JPEG and reserves an attempt against both UTC-day Redis limits before calling the provider. OpenRouter receives ZDR routing instructions. Review the account's retention settings and confirm the intended endpoint accepts two references with those settings before activating the pilot.

To validate the pilot in an isolated environment, configure the funded `OPENROUTER_API_KEY` and `REDIS_URL`, enter the owned or licensed HTTPS reference in `D13_KURTA_REFERENCE_URL` or `D13_SAREE_REFERENCE_URL`, and set `D13_PHOTO_TRY_ON_ENABLED=true`. Run six consented or licensed inputs per garment. Record cost and latency, with the identity, color, silhouette, and garment-detail checklist for each output. For production, set only the reference URLs for garments with at least five passes. The old concept image endpoint returns 410. Place Attire now opens the catalog. Paithani and Kanjeevaram have CC0 default references. The kurta reference remains opt-in through its environment setting.
