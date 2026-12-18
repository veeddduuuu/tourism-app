/** Run against a fresh Expo web export with DEMO_WEB_URL and PLAYWRIGHT_MODULE_PATH. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = process.env.DEMO_WEB_URL || "http://localhost:8082";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const errors = [];
let generations = 0;
page.on("pageerror", error => errors.push(error.message));
page.on("request", request => {
  if (request.url().includes("/ai/trip/plan")) generations++;
});

const go = path => page.goto(base + path, { waitUntil: "domcontentloaded" });
const at = path => page.waitForURL(base + path);
const click = name => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click();
const selected = async name => {
  await page.getByRole("tab", { name, selected: true, exact: true }).waitFor();
  assert.equal(await page.getByRole("tab", { selected: true }).count(), 1);
};
const switchTab = async name => {
  await page.getByRole("tab", { name, exact: true }).click();
  await selected(name);
};

try {
  await go("/");
  await click("Continue as guest");
  await selected("Home");
  assert.equal(await page.getByRole("tab").count(), 5);
  await page.locator("#home-search").press("Enter");
  await at("/search");
  await click("Back");
  await click("Open profile");
  await selected("You");
  await page.locator("#you-passport").click();
  await at("/passport");
  await page.goBack();
  await switchTab("Trips");
  await page.locator("#trips-plan").click();
  await at("/state-selector");
  await click("Back");

  await switchTab("Explore");
  const field = page.getByRole("textbox", { name: /^Search (India|places, food and festivals)$/ });
  await field.fill("Jaipur");
  await switchTab("Tools");
  await page.locator("#tools-translate").click();
  await at("/translate");
  await selected("Tools");
  await click("Back");
  await at("/tools");
  if (!await page.getByRole("button", {name:"Pocket phrasebook", exact:true}).filter({visible:true}).count()) {
    await page.locator("#tools-translate").click();
    await at("/translate");
  }
  await click("Pocket phrasebook");
  const phrases = page.getByRole("textbox", { name: "Search offline phrases" });
  await phrases.waitFor();
  await page.waitForFunction(() => {
    const box = document.querySelector('[aria-label="Search offline phrases"]')?.getBoundingClientRect();
    return box && box.top >= 0 && box.bottom < innerHeight;
  });
  await click("Back");
  await switchTab("Explore");
  assert.equal(await field.inputValue(), "Jaipur");

  for (const [detail, parent, back] of [
    ["/food/1", "/food", "Back"],
    ["/history/1", "/history", "Back"],
    ["/festival/1", "/festivals", "Back"],
  ]) {
    await go(detail);
    await click(back);
    await at(parent);
    await selected("Explore");
    await click(back);
    await at("/explore");
  }
  await go("/ai-plan");
  await selected("Trips");
  await go("/");
  await click("Plan a trip");
  await page.getByRole("textbox", { name: "Search for a state or territory" }).fill("Rajasthan");
  await click("Rajasthan");
  await click("Set trip details");
  const origin = page.getByPlaceholder("Departure city");
  await origin.fill("Pune");
  await click("Back");
  await at("/state-selector");
  await click("Back");
  await click("Continue planning");
  assert.equal(await origin.inputValue(), "Pune");
  assert.equal(generations, 0);

  const trip = JSON.parse(await readFile(new URL("./fixtures/jaipur-trip-2026-11-05.json", import.meta.url)));
  await page.clock.setFixedTime(new Date(trip.start_date + "T10:00:00Z"));
  await page.evaluate(plan => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(plan)), trip);
  await go("/");
  await click("View next stop");
  await page.waitForURL(url => url.pathname === "/trip-companion" &&
    url.searchParams.get("trip") === trip.trip_id && url.searchParams.get("day") === trip.start_date);
  assert.deepEqual(errors, []);
  console.log("PASS five tabs, anchors, phrasebook, nested and cold navigation, draft and next stop");
} finally {
  await browser.close();
}
