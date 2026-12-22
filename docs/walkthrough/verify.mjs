import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const file = process.argv[2] || "project-tracking/evidence/WALKTHROUGH-01/aaroh-walkthrough.html";
const url = pathToFileURL(resolve(file)).href;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("https://**", (route) => route.abort());
  await page.goto(url);
  const headings = [];
  const heading = page.getByRole("heading", { level: 1 });
  const next = page.getByRole("button", { name: "Next →", exact: true });
  while (await next.isEnabled()) {
    headings.push(await heading.textContent());
    assert.equal(await page.locator(".image-button img").evaluate((image) => image.complete && image.naturalWidth > 0), true);
    const previousUrl = page.url();
    const changed = page.waitForURL((location) => location.href !== previousUrl);
    await next.click();
    await changed;
    await page.waitForFunction((old) => document.querySelector("h1").textContent !== old, headings.at(-1));
  }
  assert.equal(await heading.textContent(), "Architecture, costs & readiness");
  assert.equal(new Set(headings).size, headings.length);
  await page.getByRole("button", { name: "12-min pitch" }).click();
  await heading.getByText("Home", { exact: true }).waitFor();
  assert.equal(await page.locator("#position").textContent(), "1 of 12");
  await page.getByRole("button", { name: "Desktop capture · this walkthrough" }).click();
  await page.getByRole("button", { name: "Enlarge screenshot" }).click();
  assert.equal(await page.locator("#zoom").evaluate((dialog) => dialog.open), true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Routes & controls" }).click();
  await page.getByRole("searchbox").fill("packing");
  await page.getByRole("link", { name: "Packing list and Potli AI" }).first().click();
  await heading.getByText("Packing list and Potli AI", { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []);
  console.log(`${headings.length} screens, technical close, offline media, pitch, jump index, screenshot zoom and mobile width passed`);
} finally {
  await browser.close();
}
