import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base = process.env.DEMO_WEB_URL || 'http://localhost:8082';
const output = resolve(process.env.BROWSER_EVIDENCE_DIR || 'project-tracking/evidence/frontend-routes');
const source = JSON.parse(execFileSync(process.execPath, ['scripts/ui-inventory.mjs'], { encoding: 'utf8' }));
const trip = JSON.parse(await readFile(new URL('./fixtures/jaipur-trip-2026-11-05.json', import.meta.url), 'utf8'));
const featureIds = [...(await readFile(new URL('../apps/frontend/constants/showcase.ts', import.meta.url), 'utf8'))
  .matchAll(/\{id:'([^']+)',title:/g)].map((match) => match[1]);
const samples = {
  'destination/[id]': 'destination/dc74ef89-3076-44ec-9c3d-961ffc6373ff',
  'food/[id]': 'food/27c9995d-4e17-4861-a1a6-de09ddf90c46',
  'history/[id]': 'history/unavailable-catalog-event',
  'festival/[id]': 'festival/unavailable-catalog-festival',
  'packing-list/[tripId]': 'packing-list/private-itinerary',
  'trails/[id]': 'trails/peshwa-pune-heritage',
};
const cases = source.routes.filter((sourcePath) => !sourcePath.endsWith('/_layout.tsx'))
  .flatMap((sourcePath) => {
    const route = sourcePath.replace(/^app\//, '').replace(/\.tsx$/, '').replace(/\([^/]*\)\//g, '').replace(/(^|\/)index$/, '$1');
    if (route === 'feature/[id]') return featureIds.map((id) => ({ sourcePath, path: `/feature/${id}` }));
    const path = `/${samples[route] ?? route}`;
    assert.ok(!path.includes('['), `Missing sample for ${route}`);
    return [{ sourcePath, path }];
  });
const browser = await chromium.launch({ args: ['--disable-gpu', '--renderer-process-limit=1'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
await context.addInitScript((plan) => {
  localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(plan));
}, trip);
await mkdir(output, { recursive: true });
const page = await context.newPage();
const results = [];
let errors = [];
page.on('pageerror', (err) => errors.push(err.message));
try {
  for (const entry of cases) {
    errors = [];
    try {
      const response = await page.goto(base + entry.path, { waitUntil: 'domcontentloaded', timeout: 35000 });
      assert.ok(response?.ok(), `HTTP ${response?.status()}`);
      await page.waitForFunction(() => {
        const body = document.body.innerText.trim();
        return body.length > 25 && !body.startsWith('Server Error') && !body.includes('Failed to compile');
      }, undefined, { timeout: 15000 });
      if (entry.path === '/sso-callback') {
        await page.getByRole('button', { name: 'Back to sign-in', exact: true }).click();
        await page.waitForURL('**/login');
      }
      assert.deepEqual(errors, []);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(width <= 391, `Mobile overflow to ${width}px`);
      results.push({ ...entry, landed: new URL(page.url()).pathname, status: 'PASS' });
    } catch (error) {
      results.push({ ...entry, status: 'FAIL', error: error.message });
      const slug = entry.path.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 100) || '-index';
      await page.screenshot({ path: join(output, `${slug}-failure.png`), timeout: 3000 }).catch(() => {});
    }
    if (results.length % 10 === 0) {
      await writeFile(join(output, 'route-coverage.json'), JSON.stringify(results, null, 2));
      console.log(`Reviewed ${results.length} of ${cases.length} route entries`);
    }
  }
  const failures = results.filter(({ status }) => status === 'FAIL');
  console.log(JSON.stringify({ passed: results.length - failures.length, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally {
  await writeFile(join(output, 'route-coverage.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
