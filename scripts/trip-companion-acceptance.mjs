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
// Exercise today's prompts with the recorded route, regardless of test date.
const today = new Date(Date.now()+330*60000).toISOString().slice(0,10);
const offset=Date.parse(today)-Date.parse(day.date);
for (const item of trip.itinerary.days) item.date=new Date(Date.parse(item.date)+offset).toISOString().slice(0,10);
trip.start_date=trip.itinerary.days[0].date;
trip.end_date=trip.itinerary.days.at(-1).date;
const checks = [];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir(evidence, { recursive: true });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: palace, permissions: ['geolocation'] });
  await context.addInitScript((plan) => {
    localStorage.setItem('aaroh.onboarding_done','1');
    localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(plan));
    window.open = (url) => { window.lastAarohLink = String(url); return null; };
  }, trip);
  const page = await context.newPage();
  if(process.env.ITINERARY_CATALOG_URL) await page.route('**/api/places**', async route=>{
    const u=new URL(route.request().url());
    const response=await page.request.get(process.env.ITINERARY_CATALOG_URL+u.pathname+u.search);
    await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}});
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(20000);
  const exact = (label) => page.getByText(label, { exact: true }).first();
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  await page.goto(web + '/itinerary', { waitUntil: 'domcontentloaded' });
  await button('Start trip').click();
  await page.waitForURL('**/trip-companion?*');
  const tab=name=>page.getByRole('tab',{name,exact:true}).click();
  await button("Begin today's journey").click();
  await tab('Map');
  await exact('Route map').waitFor();
  if(process.env.REQUIRE_STREET_MAP){
    await exact('Street map').waitFor({timeout:45000});
    await button('Zoom in').focus();
    await page.keyboard.press('Enter');
    await button('Recenter map').click();
  }
  await tab('List');
  await button('Directions').click();
  assert.match(await page.evaluate(()=>window.lastAarohLink),/maps\/dir/);
  await button('Trip tools').click();
  await button('Enable location').click();
  await exact('Location active').waitFor();
  await tab('Today');
  await exact('You’re near Hawa Mahal').waitFor();
  await button('Dismiss').click();
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('aaroh.trip-visits.'))),false);
  checks.push({journey:'map, list, directions, foreground arrival and dismissal without visits'});
  await button('Trip tools').click();
  if(process.env.REQUIRE_NEARBY)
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
  await tab('Today');
  await tab('Map');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width + 1, `Map overflow at ${width}`);
    if ([390, 1440].includes(width)) {
      await exact('Route map').scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(evidence, `trip-companion-${width}.png`) });
    }
  }
  await tab('List');
  await button('Stop location').click();
  await button('Update departure time').click();
  await page.getByLabel('Leaving at').fill('18:00');
  await button('Preview changes').click();
  await button('Keep original').click();
  await button('Reopen proposal').click();
  await button('Preview changes').click();
  await button('Apply changes').click();
  await page.getByText(/Adjusted from 18:00/).waitFor();
  await button('Open Hawa Mahal').click();
  if(process.env.ITINERARY_CATALOG_URL)await button('Read the story').click();
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='aaroh.manual-passport.v1'){Storage.prototype.setItem=original;throw new Error('Quota exceeded')}
      return original.call(this,key,value);
    };
  });
  await button('Mark visited').click();
  await exact('Visit saved. Stamp could not be saved.').waitFor();
  await button('Retry stamp').click();
  await page.getByText(/Manual stamp saved/).waitFor();
  await button('Add to Safarnama').click();
  await page.waitForURL(/\/feature\/safarnama/);
  assert.equal(await page.getByRole('textbox', { name: 'Journal location' }).inputValue(), 'Hawa Mahal');
  await page.getByRole('textbox', { name: 'Your travel memory' }).fill('The sandstone changed colour as the sun rose.');
  await page.locator('input[type=file]').setInputFiles(resolve('apps/frontend/assets/images/curated/hawa_mahal_new.jpg'));
  await exact('Cover').waitFor();
  await button('Save memory').click();
  await button('Edit').waitFor();
  await page.goto(web+'/trips');
  await page.getByText(/Open Trip Companion/).click();
  await tab('Journal');
  await button('View linked stamp').click();
  await button('Read memory · Hawa Mahal').waitFor();
  const entries=await page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh.journal.v1')));
  assert.equal(entries[0].photos.length,1);
  assert.equal(entries[0].trip.id,trip.trip_id);
  checks.push({journey:'review and apply, stamp retry, journal photo and linked stamp after reload'});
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
  await button('Trip tools').click();
  await button('Enable location').click();
  await exact('Location active').waitFor();
  await tab('Today');
  await context.setGeolocation(nextPalace);
  await exact('You’re near City Palace').waitFor();
  await button('Dismiss').click();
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
  await button('Trip tools').click();
  await button('ATMs').click();
  await exact('Nearby search is temporarily unavailable.').waitFor();
  await button('Search more in Maps').waitFor();
  available = true;
  await button('Retry nearby search').click();
  await exact('OpenStreetMap has no matching listings within 5 km of that location.').waitFor();
  await page.unroute(nearby);
  await button('End trip').click();
  await exact('Trip ended').waitFor();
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
    localStorage.setItem('aaroh.onboarding_done','1');
    localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(plan));
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (input) => input.name === 'geolocation' ? Promise.resolve({ state: 'denied' }) : query(input);
    navigator.geolocation.getCurrentPosition = (_, error) => error({ code: 1, message: 'Permission denied in fixture' });
  }, trip);
  const blocked = await denied.newPage();
  await blocked.goto(web + '/trip-companion', { waitUntil: 'domcontentloaded' });
  await blocked.getByRole('button', { name: 'Trip tools', exact: true }).click();
  await blocked.getByRole('button', { name: 'Enable location', exact: true }).click();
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
