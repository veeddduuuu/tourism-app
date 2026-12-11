import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const web = process.env.DEMO_WEB_URL || 'http://localhost:8082';
const api = process.env.DEMO_API_URL || 'http://localhost:3000/api';
const evidence = resolve(process.env.BROWSER_EVIDENCE_DIR || 'project-tracking/evidence/trip-companion');
const trip = JSON.parse(await readFile(new URL('./fixtures/jaipur-trip-2026-11-05.json', import.meta.url), 'utf8'));
const palace = { latitude: 26.9239, longitude: 75.8267, accuracy: 9 };
const day = trip.itinerary.days.find(({ stops }) => stops.some(({ name }) => name === 'Hawa Mahal'));
const stop = day.stops.find(({ name }) => name === 'Hawa Mahal');
Object.assign(stop, { lat: palace.latitude, lng: palace.longitude });
const nextPalace = { latitude: 26.9258, longitude: 75.8237, accuracy: 9 };
Object.assign(day.stops.find(({ name }) => name === 'City Palace'), { lat: nextPalace.latitude, lng: nextPalace.longitude });
const checks = [];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir(evidence, { recursive: true });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: palace, permissions: ['geolocation'] });
  await context.addInitScript((plan) => {
    localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(plan));
    window.open = (url) => { window.lastAarohLink = String(url); return null; };
  }, trip);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(20000);
  const exact = (label) => page.getByText(label, { exact: true }).first();
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await page.goto(web + '/itinerary', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Start trip.*Open map/ }).click();
  await page.waitForURL('**/trip-companion?*');
  await exact('Route map').waitFor();
  if (day !== trip.itinerary.days[0]) await page.getByRole('tab', { name: `Day ${trip.itinerary.days.indexOf(day) + 1}` }).click();
  await button('Start trip').click();
  await exact('You’re near Hawa Mahal').waitFor();
  await exact('Trip in progress').waitFor();
  await exact('Street map').waitFor({ timeout: 45000 });
  await button('Zoom in').focus();
  await page.keyboard.press('Enter');
  await button('Recenter map').click();
  checks.push({ journey: 'itinerary to map, browser geolocation, arrival prompt, live street tiles and keyboard zoom' });

  for (const [category, label] of [['hospital', 'Hospitals'], ['bank', 'Banks'], ['atm', 'ATMs'], ['fuel', 'Petrol pumps']]) {
    const response = page.waitForResponse((item) => item.url() === api + '/trip-companion/nearby' && item.request().method() === 'POST');
    await button(label).click();
    const result = await response;
    assert.equal(result.status(), 200, await result.text());
    assert.equal(result.headers()['cache-control'], 'no-store');
    const requested = result.request().postDataJSON();
    assert.equal(requested.category, category);
    const data = await result.json();
    assert.equal(data.radiusKm, 5);
    assert.ok(data.items.length > 0);
    assert.ok(data.items.every((item, index) => item.distanceKm <= 5 && (index === 0 || item.distanceKm >= data.items[index - 1].distanceKm)));
    const first = page.getByRole('button', { name: /^Get directions to / }).first();
    await first.click();
    const opened = new URL(await page.evaluate(() => window.lastAarohLink));
    assert.equal(opened.searchParams.get('destination'), `${data.items[0].lat},${data.items[0].lng}`);
    assert.equal(opened.searchParams.has('origin'), false);
    checks.push({ category, listings: data.items.length, distanceKm: data.items[0].distanceKm, directions: opened.pathname });
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width + 1, `Map overflow at ${width}`);
    if ([390, 1440].includes(width)) {
      await exact('Street map').waitFor({ timeout: 45000 });
      await exact('Trip Companion').scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(evidence, `trip-companion-${width}.png`) });
    }
  }
  await button('Record visit and write a memory').click();
  await page.waitForURL(/\/feature\/safarnama/);
  assert.equal(await page.getByRole('textbox', { name: 'Journal location' }).inputValue(), 'Hawa Mahal');
  await page.getByRole('textbox', { name: 'Your travel memory' }).fill('The sandstone changed colour as the sun rose.');
  await button('Save memory on this browser').click();
  await exact('Saved on this browser.').waitFor();
  await page.goto(web + '/passport?section=memories', { waitUntil: 'domcontentloaded' });
  await exact('The sandstone changed colour as the sun rose.').waitFor();
  await page.getByRole('tab', { name: 'Visits' }).click();
  await exact('Hawa Mahal').waitFor();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width + 1, `Passport overflow at ${width}`);
    if ([390, 1440].includes(width)) await page.screenshot({ path: join(evidence, `passport-${width}.png`), fullPage: true });
  }
  await page.goto(web + `/trip-companion?day=${day.date}`, { waitUntil: 'domcontentloaded' });
  await exact('Visit recorded').waitFor();
  await button('Start trip').click();
  await page.getByText(/Location active · accuracy/).waitFor();
  await context.setGeolocation(nextPalace);
  await exact('You’re near City Palace').waitFor();
  await button('Dismiss memory prompt').click();
  await exact('You’re near City Palace').waitFor({ state: 'hidden' });
  assert.equal(await exact('Visit recorded').count(), 1, 'GPS movement does not silently record the second visit');

  const nearby = '**/trip-companion/nearby';
  let available = false;
  await page.route(nearby, (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'OPTIONS, POST' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    return available
      ? route.fulfill({ status: 200, json: { items: [], source: 'openstreetmap', radiusKm: 5 }, headers })
      : route.fulfill({ status: 503, json: { error: 'Fixture temporarily unavailable' }, headers });
  });
  await button('ATMs').click();
  await exact('Nearby search is temporarily unavailable.').waitFor();
  await button('Search more in Maps').waitFor();
  available = true;
  await button('Retry nearby search').click();
  await exact('OpenStreetMap has no matching listings within 5 km of that location.').waitFor();
  await page.unroute(nearby);
  await button('End trip').click();
  await button('Start trip').waitFor();
  assert.ok(await page.evaluate(() => {
    const row = Object.keys(localStorage).find((key) => key.startsWith('aaroh.trip-visits.v1.'));
    const entry = Object.values(JSON.parse(localStorage.getItem(row)));
    return entry.length > 0 && entry.every((value) => typeof value === 'string' && Number.isFinite(Date.parse(value)));
  }));
  checks.push({ journey: 'manual stamp, trip-linked note, Passport album, saved progress, second stop arrival and explicit end' });
  checks.push({ journey: 'nearby lookup failure, Maps fallback, retry and empty results' });
  assert.deepEqual(errors, []);

  const denied = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await denied.addInitScript((plan) => {
    localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(plan));
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (input) => input.name === 'geolocation' ? Promise.resolve({ state: 'denied' }) : query(input);
    navigator.geolocation.getCurrentPosition = (_, error) => error({ code: 1, message: 'Permission denied in fixture' });
  }, trip);
  const blocked = await denied.newPage();
  await blocked.goto(web + '/trip-companion', { waitUntil: 'domcontentloaded' });
  await blocked.getByRole('button', { name: 'Start trip', exact: true }).click();
  await blocked.getByText(/Location access is blocked/).waitFor();
  await blocked.getByRole('button', { name: 'ATMs', exact: true }).click();
  await blocked.getByRole('button', { name: 'Find ATMs in Maps', exact: true }).waitFor();
  checks.push({ journey: 'permission denial explains recovery and offers Maps search' });
  assert.equal((await context.request.post(api + '/trip-companion/nearby', { data: { lat: 91, lng: 75, category: 'atm' } })).status(), 400);
  console.log(JSON.stringify(checks, null, 2));
} finally {
  await writeFile(join(evidence, 'results.json'), JSON.stringify(checks, null, 2));
  await browser.close();
}
