import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const baseURL = process.env.DEMO_WEB_URL || "http://localhost:8082";
const page = await browser.newPage({
  baseURL,
  hasTouch: true,
  viewport: { width: 320, height: 844 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(20000);
const button = (name) => page.getByRole("button", { name, exact: true }).first();
const click = (name) => button(name).click();
const go = (path) => page.goto(path, { waitUntil: "domcontentloaded" });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const body = () => page.locator("body").innerText();
try {
  for (const id of ["wardrobe", "try-on"]) {
    await go("/feature/" + id);
    await button("Next garment").waitFor();
    const illustration = page.locator("svg[aria-label*=silhouette]");
    if (id === "wardrobe") {
      const garments = new Set();
      for (let i = 1; i <= 12; i++) {
        await page.getByText(new RegExp(" · " + i + " of 12$")).waitFor();
        garments.add((await illustration.screenshot()).toString("base64"));
        await click("Next garment");
      }
      assert.equal(garments.size, 12);
      await click("Choose a garment");
      await click("Dhoti");
      assert.match(await body(), /Dhoti · 7 of 12/);
      await click("Choose a garment");
      await click("Banarasi Saree");
    }
    const original = await illustration.screenshot();
    for (const option of ["Colour Indigo", "Pattern Phulkari", "Size XL"]) {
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
    await page.getByRole("tab", { name: "Attire", selected: true }).waitFor();
    await click("Back");
    assert.equal(await page.getByLabel("City for regional outfits").inputValue(), "Jaipur");
  }
  await go("/showcase");
  const search = page.getByLabel("Find a feature", { exact: true });
  await search.fill("not-a-real-feature");
  await page.getByText("No features found. Try another word.").waitFor();
  await search.fill("try-on");
  await button("Threads of India").waitFor();
  await click("Clear search");
  const titles = await page
    .getByRole("button", { name: /^Help with / })
    .evaluateAll((items) => items.map((el) => el.getAttribute("aria-label").slice(10)));
  assert.ok(titles.length >= 29);
  assert.equal(new Set(titles).size, titles.length);
  for (const title of titles) {
    await click(title);
    await page.waitForURL((url) => url.pathname !== "/showcase");
    await page
      .getByRole("button", { name: /^(Go back|Back)$/ })
      .or(page.getByRole("tab", { name: "Home", exact: true }))
      .first()
      .waitFor();
    assert.doesNotMatch(
      await body(),
      /Unmatched Route|Link not found|EXPO_PUBLIC|Integration Pending|Coming Soon|roadmap/i,
    );
    console.log("OPEN", title, new URL(page.url()).pathname);
    await page.goBack();
    await search.waitFor();
  }
  for (const id of ["launch", "platform", "membership", "unknown-id"]) {
    await go("/feature/" + id);
    const heading = page.getByRole("heading", { name: "Link not found" });
    await heading.waitFor();
    await heading.evaluate((el) => {
      el.style.fontSize = 2 * parseFloat(getComputedStyle(el).fontSize) + "px";
      el.style.lineHeight = "1.35";
    });
    assert.ok(await heading.evaluate((el) => el.getBoundingClientRect().right <= innerWidth));
    await click("Feature guide");
    await search.waitFor();
  }
  assert.deepEqual(errors, []);
  console.log("PASS both clothing links, illustrated choices, regional handoff and Back");
} finally {
  await browser.close();
}
