import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const baseURL = process.env.DEMO_WEB_URL || "http://localhost:8082";
const evidence = process.env.D01_EVIDENCE;
if (evidence) await mkdir(evidence, { recursive: true });

const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const page = await context.newPage();
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const button = (name, from = page) => from.getByRole("button", { name, exact: true });
const text = name => page.getByText(name, { exact: true }).first();
const click = (name, from) => button(name, from).click();
const cards = page.getByTestId(/^explore-card-/);
const cover = () => page.getByTestId("explore-card-daily").first().getByRole("button", { name: /^Explore / }).first();
const titles = () => cards.getByRole("heading").allTextContents();
const shot = async name => {
  if (evidence) await page.screenshot({ path: join(evidence, "D01-" + name + "-after.png") });
};
async function city(name, option) {
  await click("Explore location: " + name);
  if (option === "All India") await click(option);
  else {
    await page.getByRole("textbox", { name: "Find a city" }).fill(option.split(" · ")[0]);
    await click(option);
  }
}
async function exists(locator) {
  await locator.waitFor({ state: "visible" });
}
async function back(url) {
  await page.goBack({ waitUntil: "domcontentloaded" });
  await page.waitForURL(url);
}

try {
  await page.goto("/explore");
  await exists(cover());
  await shot("390");
  await city("All India", "Pune · Maharashtra");
  await exists(text("Pune, Maharashtra"));
  const first = await cover().getAttribute("aria-label");
  await shot("Pune-390");

  await click("Explore location: Pune");
  await click("Near me");
  await exists(page.getByRole("alert").filter({ hasText: /Location (is blocked|wasn’t shared)/ }));
  await exists(button("Explore location: Pune"));
  await click("Nearby");
  await exists(text("Distances from Pune centre."));
  await click("10 km");
  const firstNearby = cards.first();
  await exists(firstNearby);
  const firstTitle = await firstNearby.getByRole("heading").innerText();
  await click("Nearby map");
  await exists(page.getByRole("heading", { name: "Nearby map" }));
  await exists(page.getByRole("button", { name: new RegExp("^1\\. " + firstTitle) }));
  await page.getByText(/Map numbers match|street map could not load/).waitFor();
  await shot("map-390");
  await click("List");
  await click("For you");
  await exists(button(first));

  const localStory = page.getByTestId("explore-card-tip").first();
  await exists(localStory);
  await click("Read local story", localStory);
  const guide = button("Open place guide", localStory);
  await guide.scrollIntoViewIfNeeded();
  const storyTop = (await guide.boundingBox()).y;
  await guide.click();
  await page.waitForURL(/\/destination\//);
  await click("Save on this device");
  await exists(button("Remove from device wishlist"));
  await back(/\/explore$/);
  await exists(guide);
  assert.ok(Math.abs((await guide.boundingBox()).y - storyTop) < 60, "Explore restores the story and scroll position");

  await click("Saved");
  const saved = page.getByTestId("explore-card-saved").first();
  await exists(saved);
  const savedTitle = await saved.getByRole("heading").innerText();
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(page.getByTestId("explore-card-saved").getByRole("heading", { name: savedTitle }));
  await click("Why this suggestion for " + savedTitle, saved);
  await click("Show less: " + savedTitle, saved);
  await exists(text("Suggestion hidden."));
  await click("Undo");
  await exists(saved);
  await click("Why this suggestion for " + savedTitle, saved);
  await click("Show less: " + savedTitle, saved);
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(text("No saved places match these filters."));
  await click("Feed preferences");
  await click("Reset feed preferences");
  await click("Saved");
  await exists(saved);
  await click("Why this suggestion for " + savedTitle, saved);
  await click("Already visited: " + savedTitle, saved);
  await exists(text("Recorded as a manual visit."));
  const stamp = await page.evaluate(name => JSON.parse(localStorage.getItem("aaroh.manual-passport.v1")).find(item => item.name === name), savedTitle);
  assert.equal(stamp.method, "manual");
  await click("Undo");
  await exists(saved);
  await click("Saved");

  await click("Weekend");
  await click("Date range");
  const start = page.getByRole("textbox", { name: "Start date" });
  const end = page.getByRole("textbox", { name: "End date" });
  await start.fill("2026-02-30");
  await click("Apply dates");
  await exists(page.getByRole("alert").filter({ hasText: "Enter valid dates" }));
  await start.fill("2026-12-26");
  await end.fill("2026-12-27");
  await click("Apply dates");
  await exists(text("26 Dec 2026 – 27 Dec 2026 · India time"));
  const outing = page.getByTestId("explore-card-escape").first();
  await click("View outing", outing);
  await exists(button("Open outing place", outing));
  await click("Clear dates");

  await city("Pune", "Jaipur · Rajasthan");
  await exists(text("Distances from Jaipur centre."));
  await city("Jaipur", "All India");
  await exists(button("States and regions"));
  await click("States and regions");
  await page.getByRole("textbox", { name: "Find a state or region" }).fill("Rajasthan");
  await click("Rajasthan");
  await exists(text("Jaipur, Rajasthan"));
  await click("Clear region");
  await click("For you");
  await exists(cover());
  const nationalOrder = await titles();
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(cover());
  assert.deepEqual(await titles(), nationalOrder, "reload retains the daily selection and order");
  await click("Load more discoveries");
  const more = await titles();
  assert.deepEqual(more.slice(0, nationalOrder.length), nationalOrder);
  assert.equal(new Set(more).size, more.length);
  await click("More");
  await page.getByRole("textbox", { name: "Find a discovery category" }).fill("garments");
  await click("Threads of India");
  await page.waitForURL(/\/feature\/wardrobe/);
  await exists(page.getByText(/^Banarasi Saree/));
  await back(/\/explore$/);

  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await button("Explore location: All India").scrollIntoViewIfNeeded();
    await exists(cover());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(String(width));
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => localStorage.setItem("aaroh.suvidha.v1", JSON.stringify({
    largeText: true, reducedMotion: true, relaxedPace: true,
  })));
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(cover());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot("320-large");

  // Exercise the normal application clock over an India midnight.
  await page.clock.install({ time: new Date("2026-12-18T18:29:30Z") });
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(cover());
  await click("Today");
  await exists(text("18 Dec 2026 · India time"));
  await page.clock.fastForward(48_000);
  await exists(text("19 Dec 2026 · India time"));

  // Force a network outage without substituting any successful API response.
  await page.route("**/api/**", route => route.abort("internetdisconnected"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await exists(cover());
  await exists(button("Try again"));
  await page.unroute("**/api/**");
  await click("Try again");
  await button("Try again").waitFor({ state: "hidden" });

  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 18.52043, longitude: 73.856744 });
  await click("Explore location: All India");
  await click("Near me");
  await exists(text("Distances from your current location."));
  await exists(cards.first());

  assert.deepEqual(errors, []);
  console.log("PASS Pune, denied location, list/map parity, story-to-save, Back, feedback, date/radius views, state selection, pagination, directory, responsive layouts, midnight, offline retry and granted location");
} catch (error) {
  console.error(page.url(), (await page.locator("body").innerText()).slice(0, 1100), errors);
  await shot("failure").catch(() => {});
  throw error;
} finally {
  await browser.close();
}
