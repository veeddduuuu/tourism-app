import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const baseURL = process.env.DEMO_WEB_URL || "http://localhost:8082";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
page.setDefaultTimeout(18000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const button = name => page.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true });
const click = name => button(name).click();
const see = name => page.getByText(name, { exact: typeof name === "string" }).filter({ visible: true }).first().waitFor();
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const snapshot = () => page.evaluate(() => JSON.parse(localStorage.getItem("aaroh.active-trip.v1")));
const tab = day => page.getByRole("tab", { name: new RegExp("^Day " + day + "( |$)") });
const plan = JSON.parse(await readFile(new URL("./fixtures/jaipur-trip-2026-11-05.json", import.meta.url)));
plan.request = { destination: plan.destination, start_date: plan.start_date, end_date: plan.end_date,
  travelers: 2, budget: { amount: 40000, currency: "INR" } };
plan.budget.variance = -24400;
const route = "**/api/ai/trip/**";

try {
  await page.addInitScript(() => localStorage.setItem("aaroh.onboarding_done", "1"));
  if (process.env.ITINERARY_CATALOG_URL) {
    await page.route("**/api/places**", async entry => {
      const source = new URL(entry.request().url());
      try {
        const response = await page.request.get(process.env.ITINERARY_CATALOG_URL + source.pathname + source.search);
        await entry.fulfill({ response });
      } catch { await entry.abort(); }
    });
  }
  for (const [path, heading] of [["/itinerary", "Your itinerary"], ["/trip-chat", "Edit with chat"], ["/rain-plan?day=99", "Rain plan"]]) {
    await go(path);
    await page.getByRole("heading", { name: heading }).waitFor();
    await button("Plan a trip").waitFor();
    await button("Saved trips").waitFor();
  }

  await page.evaluate(value => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(value)), plan);
  await go("/itinerary");
  await tab(2).click();
  await page.getByRole("link", { name: "Open Hawa Mahal" }).waitFor();
  await click("Trip tools");
  await click("Nearby food");
  assert.equal(new URL(page.url()).searchParams.get("city"), "Jaipur");
  assert.equal(new URL(page.url()).searchParams.get("kind"), "restaurants");
  await page.goBack();
  await tab(2).waitFor();
  assert.equal(await tab(2).getAttribute("aria-selected"), "true");
  await click("View budget");
  await see("Group cap ₹40,000");
  await see("₹15,600");
  await see("₹24,400 remaining");
  await see("₹7,800");
  await see("₹5,200");
  await button("Track spending").waitFor();
  await click("Back");
  assert.equal(await tab(2).getAttribute("aria-selected"), "true");
  console.log("PASS empty routes, day retention, nearby links and cost breakdown");

  await tab(3).click();
  const original = await snapshot();
  const names = original.itinerary.days[2].stops.map(stop => stop.name);
  await click("Edit stops");
  await click("Options for " + names[0]);
  await click("Lock stop");
  await click("Options for " + names[1]);
  assert.equal(await button("Options for " + names[0]).getAttribute("aria-expanded"), "false");
  assert.equal(await button("Move earlier").count(), 0);
  await see(/Estimated transfers/);
  await click("Cancel");
  assert.deepEqual(await snapshot(), original);
  await click("Edit stops");
  await click("Options for " + names[0]);
  await click("Lock stop");
  await click("Apply changes");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("aaroh.active-trip.v1")).itinerary.days[2].stops[0].locked);
  assert.equal(await tab(3).getAttribute("aria-selected"), "true");
  console.log("PASS schedule previews, stop locks and cancel without changes");

  await page.route(route, item => item.fulfill({ status: 401, json: { error: "Unauthorized" } }));
  await click("Trip tools");
  await click("Edit this trip with chat");
  await click("Make day two cheaper");
  await see("Proposed changes");
  await see(/₹15,600 → ₹/);
  const before = await snapshot();
  await click("Reject proposal");
  assert.deepEqual(await snapshot(), before);
  await page.getByRole("textbox", { name: "Trip edit request" }).fill("Make day two cheaper");
  await click("Send");
  await click("Apply proposal");
  await page.waitForFunction(total => JSON.parse(localStorage.getItem("aaroh.active-trip.v1")).budget.total < total, before.budget.total);
  await click("Undo last applied edit");
  assert.deepEqual(await snapshot(), before);
  await page.unroute(route);
  console.log("PASS revised estimate, reject, apply and undo");

  if (process.env.ITINERARY_WEATHER_API) {
    const weatherRoute = "**/api/ai/trip/weather-alternatives";
    let calls = 0;
    await page.route(weatherRoute, async item => {
      if (++calls === 1) return item.abort("internetdisconnected");
      const reply = await page.request.post(process.env.ITINERARY_WEATHER_API, { data: item.request().postDataJSON() });
      await item.fulfill({ response: reply });
    });
    await go("/rain-plan?day=1");
    await click("Try again");
    await see(/No live forecast yet/);
    await click("Show rainy-day options anyway");
    await see(/Assumed bad weather/);
    assert.equal(calls, 3);
    await page.unroute(weatherRoute);
    console.log("PASS rain plan network retry and forecast fallback");
  }

  const shortDay = structuredClone(plan);
  shortDay.request.preferences = { constraints: { departure: "11:00" } };
  await page.evaluate(value => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(value)), shortDay);
  await go("/itinerary?day=" + shortDay.end_date);
  await see("Outside available time");
  await click("Edit stops");
  await see("Outside available time");
  await click("Cancel");
  console.log("PASS departure conflicts on the timeline and in the editor");

  const longer = structuredClone(plan);
  for (const date of ["2026-11-15", "2026-11-16", "2026-11-17"]) {
    longer.itinerary.days.push({ ...longer.itinerary.days[0], date });
  }
  await page.evaluate(value => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(value)), longer);
  await go("/itinerary?day=2026-11-17");
  await click("Choose a day · Day 6");
  await click(/Day 5 ·/);
  assert.equal(await tab(5).getAttribute("aria-selected"), "true");
  await page.setViewportSize({ width: 320, height: 844 });
  await page.addStyleTag({ content: '[dir="auto"]{font-size:200%!important;line-height:1.4!important}' });
  await page.waitForFunction(() => document.documentElement.scrollWidth <= 320);
  assert.ok((await button("Start trip").boundingBox()).y < 844);
  console.log("PASS long trip picker and 320 px enlarged text");

  for (const [cap, label] of [[15600, "At your budget cap"], [15000, "Over budget by ₹600"]]) {
    const revised = { ...plan, request: { ...plan.request, budget: { ...plan.request.budget, amount: cap } } };
    await page.evaluate(value => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(value)), revised);
    await go("/itinerary");
    await see(label);
    await click("View budget");
    await see(label);
  }
  assert.deepEqual(errors, []);
  console.log("PASS exact cap and over-budget labels");
} catch (error) {
  console.error(page.url(), (await page.locator("body").innerText()).slice(0, 800), errors);
  throw error;
} finally {
  await browser.close();
}
