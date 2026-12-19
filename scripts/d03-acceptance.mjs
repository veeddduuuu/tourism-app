/**
 * D03 real-catalog browser acceptance. Run against a web export served with its API.
 * Set DEMO_WEB_URL, PLAYWRIGHT_MODULE_PATH and CHROMIUM_PATH as needed.
 * D03_CAPTURE=before or D03_CAPTURE=after captures screens in D03_EVIDENCE.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const baseURL = process.env.DEMO_WEB_URL || "http://localhost:3083";
const apiURL = process.env.D03_API_URL || baseURL + "/api";
const evidence = process.env.D03_EVIDENCE;
const capture = process.env.D03_CAPTURE;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(20_000);
const runtimeErrors = [];
page.on("pageerror", error => runtimeErrors.push(error.message));
const button = name => page.getByRole("button", { name, exact: true });
const field = name => page.getByRole("textbox", { name, exact: true });
const text = value => page.getByText(value, { exact: typeof value === "string" }).first();
const click = name => button(name).click();
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const see = value => text(value).waitFor();
const clickKeyboard = async name => {
  await button(name).focus();
  await page.keyboard.press("Enter");
};
const submit = async query => {
  await field("Search all content").fill(query);
  await clickKeyboard("Search");
};
const api = async path => {
  const response = await context.request.get(apiURL + path);
  assert.equal(response.status(), 200);
  return response.json();
};

async function captureScreens() {
  assert.ok(evidence, "D03_EVIDENCE is required in capture mode");
  const samples = [
    ["/search?q=Taj%20Mahal", "search", "View details for Taj Mahal"],
    ["/states?q=Rajasthan", "states", "Discover Rajasthan"],
    ["/state?name=Rajasthan", "state", /^View details for /],
    ["/map?selected=Rajasthan", "map", /^Open map place /],
  ];
  for (const width of [320, 390, 412, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 920 : 844 });
    for (const [path, name, ready] of samples) {
      await go(path);
      await button(ready).first().waitFor();
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: join(evidence, `D03-${name}-${width}-${capture}.png`) });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

async function checkSearch() {
  await go("/search");
  await submit("Taj Mahal");
  await button("View details for Taj Mahal").waitFor();
  const story = (await api("/history?limit=50")).data.find(entry => entry.eventTitle.includes("Taj Mahal"));
  assert.ok(story, "catalog has a Taj Mahal story");
  await button(new RegExp("^Open " + story.eventTitle)).first().click();
  await page.waitForURL("**/history/" + story.id);
  await page.goBack();
  assert.equal(await field("Search all content").inputValue(), "Taj Mahal");
  await button("View details for Taj Mahal").waitFor();

  await submit("Dosa");
  await click("State · All India");
  await field("Find a state filter").fill("Chennai");
  await click("Tamil Nadu");
  const foods = (await api("/foods?search=Dosa&state=Tamil%20Nadu")).data;
  assert.equal(foods.length, 1);
  await button(new RegExp("^Open " + foods[0].name + ", Tamil Nadu")).click();
  await page.waitForURL("**/food/" + foods[0].id);
  await page.goBack();
  await button("State · Tamil Nadu").waitFor();
  assert.equal(await field("Search all content").inputValue(), "Dosa");
  await click("State · Tamil Nadu");
  await field("Find a state filter").fill("Bengaluru");
  await click("Karnataka");
  await button("State · Karnataka").waitFor();
  const karnataka = (await api("/foods?search=Dosa&state=Karnataka")).data;
  await button(new RegExp("^Open " + karnataka[0].name + ", Karnataka")).click();
  await page.waitForURL("**/food/" + karnataka[0].id);
  await page.goBack();
  await click("Reset filters");

  await submit("Diwali");
  const diwali = (await api("/festivals?search=Diwali")).data;
  const festive = diwali.find(item => item.month);
  assert.ok(festive);
  const month = number => new Date(2000, number - 1, 1).toLocaleString("en-IN", { month: "long" });
  await click("Festival month · Any");
  await see("Festival months are approximate. Confirm dates before planning a visit.");
  const otherMonth = [1, 2, 3].find(month => !diwali.some(item => item.month === month));
  await click(month(otherMonth));
  await see(/No matches for “Diwali”/);
  await click("Festival month · " + month(otherMonth));
  await click(month(festive.month));
  await see(new RegExp("Usually in " + month(festive.month)));
  await button(new RegExp("^Open " + festive.name)).first().click();
  await page.waitForURL("**/festival/*");
  const festivalMatches = (await api("/festivals?search=Diwali&month=" + festive.month)).data;
  assert.ok(festivalMatches.some(item => new URL(page.url()).pathname === "/festival/" + item.id));
  await page.goBack();
  await button("Festival month · " + month(festive.month)).waitFor();
  await click("Reset filters");

  await submit("Rajasthan");
  await click("Discover Rajasthan");
  await page.waitForURL("**/state?name=Rajasthan");
  await click("Next places");
  await see(/Places to visit · 21/);
  await click("Back");
  assert.equal(await field("Search all content").inputValue(), "Rajasthan");
  await submit("zzzxxyy-no-match");
  await see(/No matches for/);
  await click("Clear search");
  assert.equal(await field("Search all content").inputValue(), "");
  await see("Recent searches");
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("zzzxxyy-no-match").waitFor();
  await click("Clear recent searches");
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("Discovery city · All India").waitFor();
  assert.equal(await button("zzzxxyy-no-match").count(), 0);
  console.log("PASS live places, regions, dishes, festivals and stories; filters, back, empty and recent clearing");
}

async function checkCities() {
  await go("/search");
  await click("Discovery city · All India");
  await click("Suggest a city near me");
  await see(/Location access is off/);
  await field("Find a discovery city").fill("Pune");
  await clickKeyboard("Set discovery city to Pune, Maharashtra");
  await button("Discovery city · Pune").waitFor();
  await submit("Jaipur");
  await click("Explore Jaipur, Rajasthan on map");
  await page.waitForURL(url => url.pathname === "/map" && url.searchParams.get("city") === "Jaipur");
  await page.goBack();
  await button("Discovery city · Pune").waitFor();
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("Map of Pune").waitFor();
  await click("Map of Pune");
  await page.waitForURL(url => url.pathname === "/map" && url.searchParams.get("city") === "Pune");

  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 0, longitude: 0, accuracy: 50 });
  await go("/search");
  await click("Discovery city · Pune");
  await click("Suggest a city near me");
  await see(/No catalog city is close enough/);
  await context.setGeolocation({ latitude: 18.52, longitude: 73.86, accuracy: 50 });
  await click("Suggest a city near me");
  await see(/Nearby catalog city · Pune/);
  await button("Use Pune as discovery city").waitFor();
  console.log("PASS GPS refusal and out-of-coverage recovery; manual city persists separately from city results");
}

async function checkMap() {
  const directory = (await api("/catalog/states")).data;
  const region = directory.find(item => item.placeCount > 50);
  assert.ok(region, "catalog has a paginated region");
  await go("/map");
  await click("List");
  await field("Find a state or territory").fill(region.name);
  await clickKeyboard("Map region " + region.name);

  const listRows = () => page.getByRole("button", { name: /^Open map place / }).evaluateAll(elements =>
    elements.map(element => element.getAttribute("aria-label")));
  await button("Next map page").waitFor();
  assert.equal((await listRows()).length, 50);
  await click("Next map page");
  await see("Places · page 2");
  const pageTwo = (await api("/places?state=" + encodeURIComponent(region.name) + "&page=2&limit=50")).data;
  const expected = pageTwo.map(item => "Open map place " + item.name);
  assert.deepEqual(await listRows(), expected);
  await click("Map");
  assert.deepEqual(await listRows(), expected);
  const plotted = pageTwo.find(item => item.lat != null && item.lng != null);
  assert.ok(plotted);
  await clickKeyboard("Select " + plotted.name + " on map");
  await button("Open " + plotted.name).waitFor();
  await page.locator("svg circle").and(page.getByLabel(plotted.name, { exact: true })).click();
  await click("Open " + plotted.name);
  await page.waitForURL("**/destination/" + plotted.id);
  await page.goBack();
  await see("Places · page 2");
  await button("Open " + plotted.name).waitFor();
  await click("List");
  assert.deepEqual(await listRows(), expected);

  const places = (await api("/places?state=Rajasthan&limit=50")).data;
  const missing = places.find(item => item.lat == null || item.lng == null);
  assert.ok(missing, "catalog has a Rajasthan place with missing coordinates");
  await go("/map?selected=Rajasthan");
  await button("Open map place " + missing.name).waitFor();
  assert.equal(await button("Select " + missing.name + " on map").count(), 0);
  await see("No map pin");
  await click("List");
  await click("Open map place " + missing.name);
  await page.waitForURL("**/destination/" + missing.id);
  await page.goBack();
  await button("Open map place " + missing.name).waitFor();
  assert.equal(await button("List").getAttribute("aria-pressed"), "true");
  console.log("PASS map/list page parity, keyboard pin selection, canonical detail and back, missing coordinates");
}

try {
  if (evidence) await mkdir(evidence, { recursive: true });
  if (capture) {
    assert.ok(["before", "after"].includes(capture), "D03_CAPTURE must be before or after");
    await captureScreens();
  } else {
    await checkSearch();
    await checkCities();
    await checkMap();
  }
  assert.deepEqual(runtimeErrors, []);
} catch (error) {
  if (evidence) await page.screenshot({ path: join(evidence, "D03-failure.png") }).catch(() => {});
  console.error(page.url(), (await page.locator("body").innerText()).slice(0, 1100), runtimeErrors);
  throw error;
} finally {
  await browser.close();
}
