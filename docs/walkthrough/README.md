# Aaroh product walkthrough

Use the packaged `aaroh-walkthrough.html` in a browser. It opens offline with the screen captures embedded. Open **All screens** for the complete presentation, **12-min pitch** for a short tour, or **Routes & controls** for the searchable UI audit. Use the arrow buttons or the left/right arrow keys. Select a screenshot to enlarge it. Live links open the public Render build in a separate tab.

The route coverage spans every non-layout Expo file. The scenes include conditional paths, aliases and repeated views that have different jobs. The appendix pairs the rendered labels with the source JSX inventory, which includes conditional and platform-specific entries. Route render evidence is separate from action-level verification.

## Regenerate

1. Start a same-origin Expo web export and backend with access to the catalog. For the guest capture configuration set `EXPO_NO_DOTENV=1`, `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=''` and `EXPO_PUBLIC_API_URL=/api` when exporting the frontend. Use an isolated browser profile and prepared account for any new account-backed evidence.
2. Set `PLAYWRIGHT_MODULE_PATH` to a Playwright installation with Chromium. Set `WALKTHROUGH_APP_URL` if the local URL differs from `http://localhost:8382`.
3. Run `node docs/walkthrough/capture.mjs`, `node docs/walkthrough/build.mjs`, and `node docs/walkthrough/verify.mjs` from the repository root. Build checks every non-layout route is represented, the local captures loaded successfully and did not overflow mobile width, and the speaker notes refer to valid scenes.
4. Historical acceptance screenshots are local evidence under `project-tracking/evidence`. Their captions and paths live in `notes.json`. Refresh the dated catalog counts, tariffs, deployment revision and provider gates in `technical.json` for a later presentation. The generated file and all captures stay in the ignored evidence folder.

## Evidence labels

The primary images show the 22 Dec local guest interface. Trip-dependent scenes load the repository’s recorded November Jaipur plan into the isolated browser. Earlier captures show completed steps or account-backed states and carry a provenance caption. The rain proposal is explicitly labeled with simulated weather. The local export and Render deployment have different revisions. Check which environment you are showing before demonstrating a provider or account action.
