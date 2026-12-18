import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const button = name => page.getByRole("button", { name, exact: true });
const click = name => button(name).click();
const field = name => page.getByRole("textbox", { name, exact: true });
const see = value => page.getByText(value, { exact: true }).first().waitFor({ state: "visible" });
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const shots = process.env.PLANNER_EVIDENCE;
const photo = name => shots ? page.screenshot({ path: shots + "/" + name + ".png" }) : Promise.resolve();
const planEndpoint = "**/ai/trip/plan";

try {
  await page.clock.setFixedTime(new Date("2027-02-05T12:00:00Z"));
  await page.addInitScript(() => localStorage.setItem("aaroh.onboarding_done", "1"));
  await go("/ai-plan");
  await click("Plan a new trip");
  await field("Search for a state or territory").fill("Rajasthan");
  await click("Rajasthan");
  await click("Set trip details");
  assert.ok(await button("Set budget").isDisabled());
  await field("Origin").fill("New Delhi");
  await field("Destination").fill("Jaipur, Rajasthan");
  await click("Back");
  await click("Back");
  await page.getByRole("button", { name: /Continue planning/ }).click();
  assert.equal(await field("Origin").inputValue(), "New Delhi");
  await click("End date");
  assert.ok(await button("2027-02-11").isDisabled());
  await click("2027-02-14");
  await field("arrival").fill("25:30");
  assert.ok(await button("Set budget").isDisabled());
  await field("arrival").fill("10:30");
  await field("departure").fill("17:00");
  await click("Set budget");

  await click("Add traveller");
  for (let i = 0; i < 3; i++) {
    await click("Per person");
    assert.equal(await field("Budget in INR").inputValue(), "13333.33");
    await click("Whole trip");
    assert.equal(await field("Budget in INR").inputValue(), "40000");
  }
  await click("Remove traveller");
  await click("Adjust budget split");
  await click("Increase Stay");
  await see("₹16,000 · 40%");
  await see("₹10,000 · 25%");
  await see("₹14,000 · 35%");
  await click("Adjust budget split");
  await click("Travel style");
  await click("Local culture");
  await click("Pace, stay & transport");
  await click("Relaxed");
  assert.equal(await button("Local culture").getAttribute("aria-pressed"), "true");
  await click("Interests & trip needs");
  await see("Pilgrimage planning is currently available for Amritsar, Punjab.");
  await click("Review trip");
  await click("Edit Dates");
  assert.equal(await button("Start date").getAttribute("aria-expanded"), "true");
  await click("2027-02-12");
  await click("2027-02-12");
  await click("Review trip");
  await click("Edit Budget");
  assert.equal(await page.getByText("Stay", { exact: true }).count(), 0);
  await click("Review trip");
  await click("Edit Dates");
  await click("2027-02-12");
  await click("2027-02-14");
  await click("Review trip");
  await see(/40% stay · 25% transport/);
  await see(/Local culture · relaxed pace/);
  console.log("PASS alias, draft, invalid times and dates, cap conversion, spending targets, day trip and style edits");

  let requests = 0;
  const attemptKeys = [];
  let firstRequest;
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  await page.route(planEndpoint, async route => {
    if (route.request().method() !== "POST") return route.continue();
    requests++;
    attemptKeys.push(route.request().headers()["idempotency-key"]);
    if (requests === 1) {
      firstRequest = route.request().postDataJSON();
      await hold;
    }
    await route.fulfill({ status: 503, json: { code: "unavailable", error: "Unavailable" } }).catch(() => {});
  });
  await click("Plan my trip");
  await see("Building your itinerary");
  assert.equal(requests, 1);
  assert.equal(await button("Plan my trip").count(), 0);
  assert.equal(firstRequest.budget.amount, 40000);
  assert.deepEqual(firstRequest.preferences.constraints.allocation, { stay: 40, travel: 25 });
  assert.equal(firstRequest.preferences.pace, "relaxed");
  await photo("review-progress-390-guest-after");
  await click("Stop waiting");
  release();
  await click("Plan my trip");
  await button("Try again").waitFor();
  await photo("review-error-390-guest-after");
  await click("Try again");
  await button("Edit trip details").waitFor();
  assert.equal(requests, 3);
  assert.match(attemptKeys[0], /^[\da-f-]{36}$/);
  assert.deepEqual([...new Set(attemptKeys)], [attemptKeys[0]]);
  await click("Edit trip details");
  assert.equal(await field("Origin").inputValue(), "New Delhi");
  await field("Destination").fill("Amritsar, Punjab");
  await click("Review trip");
  await click("Edit Travel style");
  await click("Include the Amritsar pilgrimage");
  await click("Review trip");
  await see("Amritsar pilgrimage");
  await page.unroute(planEndpoint);
  console.log("PASS request values, submission lock, cancel, retry and Amritsar gate");

  await go("/plan-with-aarohi");
  await field("Message Aarohi").fill(
    "Three travellers from New Delhi to Jaipur on 12 February 2027 and return on 14 February 2027. Our total budget is 40000 INR and we like monuments.");
  if (process.env.PLANNER_BRIEF_API) {
    await page.route("**/ai/trip/brief", async route => {
      const response = await page.request.post(process.env.PLANNER_BRIEF_API, { data: route.request().postDataJSON() });
      await route.fulfill({ response });
    });
  }
  await click("Send");
  await click("Review trip");
  await see("Review your trip");
  await click("Edit Route");
  assert.ok(await field("Origin").evaluate(el => el === document.activeElement));
  await field("Origin").fill("Pune");
  await click("Review trip");
  await see("Pune → Jaipur");
  await see(/₹40,000 group budget · 3 travellers/);
  await page.setViewportSize({ width: 320, height: 660 });
  await page.addStyleTag({ content: '[dir="auto"] { font-size: 200% !important; line-height: 1.4 !important; }' });
  await page.waitForFunction(() => document.documentElement.scrollWidth <= 320);
  await button("Edit Route").focus();
  await page.keyboard.press("Enter");
  await field("Origin").waitFor();
  await button("Review trip").focus();
  assert.ok((await button("Review trip").boundingBox()).y < 660);
  await page.keyboard.press("Enter");
  await see("Pune → Jaipur");
  console.log("PASS real brief, editable review, 320px large text and keyboard");
  if (process.env.PLANNER_PLAN_API) {
    await page.route(planEndpoint, async route => {
      const response = await page.request.post(process.env.PLANNER_PLAN_API, {
        data: route.request().postDataJSON(), timeout: 180000,
        headers: { "Idempotency-Key": route.request().headers()["idempotency-key"] },
      });
      await route.fulfill({ response });
    });
    const response = page.waitForResponse(r => r.url().endsWith("/ai/trip/plan") && r.ok(), { timeout: 180000 });
    await click("Plan my trip");
    const plan = await (await response).json();
    await page.waitForURL("**/itinerary");
    await button("View budget").waitFor();
    assert.ok(plan.itinerary.days.length);
    console.log("PASS real generation and itinerary handoff");
  }
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(page.url(), (await page.locator("body").innerText()).slice(-650), errors);
  throw error;
} finally {
  await browser.close();
}
