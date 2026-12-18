import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const profile = await mkdtemp(join(tmpdir(), "aaroh-collection-"));
const errors = [];
let context, page;
async function launch() {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
    viewport: { width: 320, height: 844 },
  });
  page = await context.newPage();
  page.setDefaultTimeout(18000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("aaroh.onboarding_done", "1"));
  if (process.env.CATALOG_ORIGIN)
    await page.route("**/api/places**", async (route) => {
      const url = new URL(route.request().url());
      const response = await page.request.get(process.env.CATALOG_ORIGIN + url.pathname + url.search);
      await route.fulfill({
        response,
        headers: { ...response.headers(), "access-control-allow-origin": "*" },
      });
    });
}
const go = (path) => page.goto(path, { waitUntil: "domcontentloaded" });
const visible = (locator) => locator.filter({ visible: true }).first();
const button = (name) => visible(page.getByRole("button", { name, exact: typeof name === "string" }));
const click = (name) => button(name).click();
const see = (name) => visible(page.getByText(name, { exact: typeof name === "string" })).waitFor();
const shot = async (name) => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.BROWSER_EVIDENCE_DIR)
    await page.screenshot({ path: process.env.BROWSER_EVIDENCE_DIR + "/" + name + "-320-guest-after.png" });
};
try {
  await launch();
  await go("/profile");
  await click("Suvidha");
  for (const name of ["Larger text", "Reduced motion", "Relaxed pace"]) {
    await page.getByLabel(name, { exact: true }).click();
    await see(name + " on");
  }
  await page.reload();
  await see("Travel preferences");
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("aaroh.suvidha.v1"))), {
    largeText: true,
    reducedMotion: true,
    relaxedPace: true,
  });
  await shot("preferences-active");
  await click("Back");
  await button("Cultural Passport").waitFor();
  await shot("library-large");
  console.log("PASS preferences and library return");
  await click("Cultural Passport");
  await see("Manual stamps");
  await page.getByRole("tab", { name: "Badges" }).click();
  await see("Account visits and badges");
  await shot("guest-badges");
  const place = "dc74ef89-3076-44ec-9c3d-961ffc6373ff";
  await go("/destination/" + place);
  await click("Save on this device");
  await button("Remove from device wishlist").waitFor();
  await click("Mark Hawa Mahal visited manually");
  await button("Recorded in manual Passport").waitFor();
  await page?.unrouteAll({ behavior: "wait" });
  await context.close();
  await launch();
  await go("/wishlist");
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem("aaroh.suvidha.v1")).largeText),
    true,
  );
  await button("View details for Hawa Mahal").waitFor();
  await shot("wishlist-saved");
  await click("Remove from device wishlist");
  await see(/Save a place from its details/);
  await go("/passport");
  await see("Manual check-in");
  await shot("manual-stamp");
  await click("Remove manual visit to Hawa Mahal");
  await click("Keep manual visit");
  await see("Manual check-in");
  await click("Remove manual visit to Hawa Mahal");
  await click("Confirm remove manual visit");
  await see(/Open a place you’ve visited/);
  console.log("PASS guest wishlist, manual stamp, badge boundary and confirmed removal");
  await go("/feature/safarnama");
  await click("New memory");
  const field = (name) => page.getByRole("textbox", { name, exact: true });
  await field("Journal location").fill("Jaipur");
  await field("Memory date").fill("2026-11-13");
  await field("Your travel memory").fill("Sandstone windows");
  const input = page.locator("input[type=file]");
  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = () => {
      URL.createObjectURL = create;
      throw new DOMException("Photo access denied", "NotAllowedError");
    };
  });
  await input.setInputFiles("apps/frontend/assets/images/curated/hawa_mahal_new.jpg");
  await see(/Could not read this photo/);
  assert.equal(await field("Your travel memory").inputValue(), "Sandstone windows");
  await input.setInputFiles({
    name: "unreadable.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await see(/Could not read this photo/);
  assert.equal(await field("Your travel memory").inputValue(), "Sandstone windows");
  await click("Save memory");
  await button("Edit").waitFor();
  // A blocked clipboard should leave selectable text without exporting a photo.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  });
  await click("Copy text");
  await see(/A memory from Jaipur.*2026-11-13.*Sandstone windows/s);
  await page.reload();
  await field("Search saved memories").fill("windows");
  await click("Open Jaipur, 2026-11-13");
  await click("Edit");
  await input.setInputFiles("apps/frontend/assets/images/curated/hawa_mahal_new.jpg");
  await field("Photo 1 caption").fill("Hawa Mahal");
  await click("Save changes");
  await see("Hawa Mahal");
  await page?.unrouteAll({ behavior: "wait" });
  await context.close();
  await launch();
  await go("/feature/safarnama");
  await field("Search saved memories").fill("Hawa Mahal");
  await shot("photo-search");
  await click("Export");
  await click("Select matches");
  const popup = page.waitForEvent("popup");
  await click("Print / PDF (1)");
  const preview = await popup;
  await preview.getByText("Sandstone windows").waitFor();
  assert.equal(await preview.locator("img").count(), 1);
  await preview.close();
  await click("Cancel export");
  await click("Open Jaipur, 2026-11-13");
  await click("Delete");
  await click("Keep memory");
  await see("Sandstone windows");
  await click("Delete");
  await click("Confirm delete");
  await see("Where did you go?");
  await page.reload();
  await see("Where did you go?");
  console.log(
    "PASS denied and unreadable photos, text sharing fallback, text-only reload, photo edit, caption search, PDF preview and deletion",
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(0, 500), errors);
  throw e;
} finally {
  await page?.unrouteAll({ behavior: "wait" });
  await context?.close();
  await rm(profile, { recursive: true, force: true });
}
