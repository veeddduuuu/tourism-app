import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const baseURL = process.env.DEMO_WEB_URL || "http://localhost:8082";
const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 320, height: 844 }, reducedMotion: "reduce" });
page.setDefaultTimeout(20000);
const button = name => page.getByRole("button", { name, exact: true }).first();
const click = name => button(name).click();
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const body = () => page.locator("body").innerText();
try {
  for (const id of ["wardrobe","try-on"]) {
    await go("/feature/" + id);
    await button("Next garment").waitFor();
    const illustration = page.locator("svg[aria-label*=silhouette]");
    const original = await illustration.screenshot();
    for (const option of ["Colour Indigo","Pattern Phulkari","Size XL"]) {
      const before = await illustration.screenshot();
      await click(option);
      assert.match(await button(option).innerText(), /✓/);
      assert.ok(!before.equals(await illustration.screenshot()), option);
    }
    await click("Next garment");
    assert.match(await body(), /Kanjeevaram/);
    assert.ok(!original.equals(await illustration.screenshot()));
    assert.match(await body(), /fictional traveller/);
    await page.getByLabel("City for regional outfits").fill("Jaipur");
    await click("Browse outfits by city");
    await page.waitForURL(/place-hub.*city=Jaipur.*tab=wear/);
    await page.getByRole("tab",{name:"Attire",selected:true}).waitFor();
    await click("Back");
    assert.equal(await page.getByLabel("City for regional outfits").inputValue(),"Jaipur");
  }
  assert.deepEqual(errors, []);
  console.log("PASS both clothing links, illustrated choices, regional handoff and Back");
} finally { await browser.close(); }
