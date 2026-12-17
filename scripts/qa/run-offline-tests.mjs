import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LOADER = './scripts/qa/register-loader.mjs';

// Dependency-free suites runnable on stock Node v22+ without installing node_modules.
// Suites importing zod, jsonwebtoken, pbf, drizzle-orm, or using value-style interface
// imports (`culture.test.ts`, `journal.test.ts`) require `npm ci` + ts-node in integration (Q09).
const TEST_SUITES = [
  // QA functional & regression suites (Q04)
  'scripts/qa/domain-functional.test.ts',
  'scripts/qa/architecture-regression.test.ts',
  // Dependency-free frontend suites
  'apps/frontend/utils/recipeScale.test.ts',
  'apps/frontend/lib/offlinePacks.test.ts',
  'apps/frontend/lib/expenses.test.ts',
  'apps/frontend/lib/routeOrder.test.ts',
  'apps/frontend/lib/telemetry.test.ts',
  'apps/frontend/lib/tripCompanion.test.ts',
  'apps/frontend/lib/tripReview.test.ts',
  'apps/frontend/services/http.test.ts',
  // Dependency-free backend suites
  'apps/backend/src/ingest/assign.test.ts',
  'apps/backend/src/ingest/category.test.ts',
  'apps/backend/src/services/attribution.test.ts',
  'apps/backend/src/services/catalogMatch.test.ts',
  'apps/backend/src/services/osmProvider.test.ts',
  'apps/backend/src/services/passport.test.ts',
  'apps/backend/src/services/storyGrounding.test.ts',
  'apps/backend/src/services/weatherRerouteLogic.test.ts',
];

const res = spawnSync(
  process.execPath,
  ['--no-warnings', '--experimental-strip-types', '--import', LOADER, '--test', ...TEST_SUITES],
  { cwd: REPO_ROOT, stdio: 'inherit' }
);

process.exit(res.status ?? 1);
