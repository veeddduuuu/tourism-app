import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({
    baseURL: process.env.DEMO_WEB_URL || 'http://localhost:8082',
    permissions: [], reducedMotion: 'reduce', viewport: { width: 320, height: 844 },
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const id = 'dc74ef89-3076-44ec-9c3d-961ffc6373ff';
  const button = name => page.getByRole('button', { name, exact: true }).first();
  const click = name => button(name).click();
  const shot = async state => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.BROWSER_EVIDENCE_DIR) {
      await page.screenshot({ path: process.env.BROWSER_EVIDENCE_DIR + '/wishlist-320-' + state + '-after.png' });
    }
  };
  await page.route('**/api/places**', route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem('aaroh.onboarding_done', '1');
    localStorage.setItem('aaroh.suvidha.v1', JSON.stringify({ largeText: true, reducedMotion: true, relaxedPace: true }));
  });
  await page.goto('/wishlist');
  await page.evaluate(id => localStorage.setItem('aaroh.wishlist.v1', JSON.stringify([id, id])), id);
  await page.reload();
  await button('View details for Hawa Mahal').waitFor();
  await click('Near me');
  await page.getByText(/Search by city or/).first().waitFor();
  await click('Show map');
  await page.getByText(/0 mapped/).first().waitFor();
  await click('Hide map');
  await click('Notes & move');
  await page.getByLabel('Private note').fill('Morning visit');
  await page.getByLabel('Move to theme').fill('Palaces');
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  await page.getByLabel('Visit date (YYYY-MM-DD)').fill(today);
  await click('Save changes');
  await click('Theme');
  await page.getByText('Palaces · 1', { exact: true }).first().waitFor();
  await click('Rediscover (1)');
  await button('Dismiss suggestion').scrollIntoViewIfNeeded();
  await shot('rediscover');
  await click('Dismiss suggestion');
  await page.reload();
  await button('Allow suggestions').waitFor();
  await page.getByText('Morning visit', { exact: true }).first().waitFor();
  await page.getByLabel('Search places, notes and collections').fill('unmatched');
  await click('No matches · Show all');
  await click('Mark visited');
  await click('Remove from device wishlist');
  await click('Undo removal');
  await page.reload();
  await button('Mark unvisited').waitFor();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('aaroh.wishlist.v1'))), [id]);

  // Reopen the persisted state of a successful catalog lookup with no matching row.
  await page.evaluate(id => localStorage.setItem('aaroh.collections.v1.device.catalog',
    JSON.stringify({ ids: id, fetched: new Date().toISOString(), places: [] })), id);
  await page.reload();
  const missing = page.getByText(/No longer in the catalog/).first();
  await missing.waitFor();
  await missing.scrollIntoViewIfNeeded();
  await shot('removed');
  await page.getByText('Morning visit', { exact: true }).first().waitFor();
  assert.equal(await button('View details for Hawa Mahal').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS device saves, denied location, offline edits, dismissal, undo and withdrawn record');
} finally {
  await browser.close();
}
