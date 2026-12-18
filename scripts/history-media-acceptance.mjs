import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 320, height: 844 }, reducedMotion: "no-preference" });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const button = name => page.getByRole("button", { name, exact: true }).filter({ visible: true });
const click = name => button(name).click();
const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
try {
  await go("/history");
  const modern = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith("/history") && url.searchParams.get("period") === "modern" && response.ok();
  });
  await click("Modern period");
  // The modern period also contains British-era events. Verify the selected record itself.
  const [entry] = (await (await modern).json()).data;
  const first = page.getByRole("button").filter({ hasText: entry.eventTitle }).first();
  await first.click();
  await page.waitForURL(/\/history\//);
  await see("Historical event");
  assert.ok(new URL(page.url()).pathname.endsWith("/history/" + entry.id));
  await see(entry.eventTitle);
  await page.getByText(new RegExp(entry.era + " era", "i")).filter({ visible: true }).first().waitFor();
  await click("Back");
  await button("Modern period").waitFor();
  assert.equal(await button("Modern period").getAttribute("aria-pressed"), "true");
  await click("Taj Mahal · Then & now");
  const slider = page.getByRole("slider");
  await slider.press("ArrowRight");
  assert.equal(await slider.inputValue(), "51");
  await slider.press("Home");
  assert.equal(await slider.inputValue(), "0");
  await slider.press("End");
  assert.equal(await slider.inputValue(), "100");
  for (const [title, value] of [["Show more of then", "75"], ["Half & half", "50"], ["Show more of now", "25"]]) {
    await click(title);
    assert.equal(await slider.inputValue(), value);
  }
  await see("Stories behind the marble");
  console.log("PASS era, return and keyboard comparison");
  const missing = "**/taj_1900*.jpg";
  await page.route(missing, route => route.abort());
  await page.reload();
  await see("The comparison photos couldn’t load.");
  await page.unroute(missing);
  await click("Try again");
  await slider.waitFor();
  console.log("PASS missing comparison and retry");
  await go("/cinema");
  await click("Play motion");
  const photo = page.getByLabel("Taj Mahal still photograph");
  const transform = () => photo.evaluate(el => getComputedStyle(el).transform);
  await page.waitForTimeout(800);
  const moving = await transform();
  await page.waitForTimeout(500);
  assert.notEqual(await transform(), moving);
  await click("Pause motion");
  await page.waitForTimeout(150);
  const paused = await transform();
  await page.waitForTimeout(500);
  assert.equal(await transform(), paused);
  await click("Next");
  await see("Hawa Mahal");
  await click("Browse landmark films");
  await see("Landmark films");
  await page.locator("video").or(page.getByText(/unavailable right now|No curated videos/)).first().waitFor();
  await click("Back");
  await see("Hawa Mahal");
  console.log("PASS motion, pause, next and film exit");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go("/cinema");
  await see("Reduced motion is on. Choose another photo below.");
  assert.equal(await button("Play motion").count(), 0);
  await click("Next");
  await see("Hawa Mahal");
  assert.deepEqual(errors, []);
  console.log("PASS reduced motion");
} finally {
  await browser.close();
}
