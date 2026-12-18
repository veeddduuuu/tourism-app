import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 320, height: 844 }, reducedMotion: "reduce" });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const button = name => page.getByRole("button", { name, exact: true });
const click = name => button(name).click();
const field = name => page.getByRole("textbox", { name });
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const see = text => page.getByText(text, { exact: true }).first().waitFor();
const shot = async name => {
  if (process.env.DISCOVERY_EVIDENCE) await page.screenshot({ path: process.env.DISCOVERY_EVIDENCE + "/" + name + "-320-detail-after.png" });
};
try {
  await go("/explore");
  const search = field(/^Search (India|places, food and festivals)$/);
  await search.waitFor();
  const searchLabel = await search.getAttribute("aria-label");
  await click("Help with " + searchLabel);
  const hint = page.getByText(/Pick a city for a local feed|Search by name, or choose Map/);
  await hint.waitFor();
  await search.fill("Rajasthan");
  await hint.waitFor({state:"hidden"});
  await click("Search");
  await click("Discover Rajasthan");
  await click("Next places");
  await page.getByText(/Places to visit · 21/).waitFor();
  const detail = page.getByRole("button", { name: /^View details for/ }).nth(2);
  await detail.scrollIntoViewIfNeeded();
  const label = await detail.getAttribute("aria-label");
  const top = (await detail.boundingBox()).y;
  await detail.click();
  await page.waitForURL(/\/destination\//);
  await page.getByRole("button", { name: /Save on this device|Remove from device wishlist/ }).waitFor();
  await page.goBack();
  await button(label).waitFor();
  await page.waitForTimeout(500);
  assert.ok(Math.abs((await button(label).boundingBox()).y - top) < 40, "place list scroll restored");
  await click("Back");
  assert.equal(await field(/Search all content/).inputValue(), "Rajasthan");
  await button("Discover Rajasthan").waitFor();
  console.log("PASS Explore → Search → region → second page → place → Back, scroll and query");
  await go("/map");
  await button("List").waitFor();
  const outline = page.locator('path[aria-label="Select Rajasthan"]');
  assert.ok((await outline.boundingBox()).y < 844);
  await outline.click();
  await click("List");
  await see("Rajasthan");
  await click("All India");
  const names = await page.getByRole("button", { name: /^Map region / }).allTextContents();
  const longest = names.sort((a,b) => b.length - a.length)[0];
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[dir="auto"]')) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize = size * 2 + "px";
      el.style.lineHeight = "1.4";
    }
  });
  for (const name of new Set(["Andaman & Nicobar", "Arunachal Pradesh", longest])) {
    const row = button("Map region " + name);
    await row.scrollIntoViewIfNeeded();
    assert.ok(await row.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= 320));
    await shot(name.split(" ")[0]);
  }
  await field(/Find a state/).fill("Andaman and Nicobar");
  await click("Map region Andaman & Nicobar");
  await click("Map");
  await see("Andaman & Nicobar");
  await click("View places");
  await page.getByRole("button", { name: /^View details for/ }).first().waitFor();
  console.log("PASS visible map, outline and list selection, search and double-size names", longest);
  await go("/states");
  await field(/^Filter states/).fill("zzzzzzzzz");
  await see("No regions found. Try a different name.");
  await click("Clear filter");
  await field(/^Filter states/).fill("Jaipur");
  await click("Discover Rajasthan");
  await click("Plan here");
  await page.waitForURL(/trip-preferences/);
  assert.equal(await field(/^Destination$/).inputValue(), "Rajasthan");
  assert.deepEqual(errors, []);
  console.log("PASS empty filter, capital search and planner destination");
} catch (e) {
  console.log(page.url(), (await page.locator("body").innerText()).slice(0,260), errors);
  await shot("failure");
  throw e;
} finally { await browser.close(); }
