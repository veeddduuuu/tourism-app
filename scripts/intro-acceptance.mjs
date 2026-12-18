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
const home = () => page.getByRole("tab", { name: "Home", selected: true }).waitFor();
const done = () => page.evaluate(() => localStorage.getItem("aaroh.onboarding_done"));
const step = n => page.getByText("Step " + n + " of 3").waitFor();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
try {
  await go("/");
  await button("Get started").waitFor();
  assert.equal(await page.locator("video").count(), 0);
  await click("Suvidha · Text and motion");
  await page.getByLabel("Larger text", { exact: true }).click();
  await click("Back");
  await button("Get started").waitFor();
  assert.equal(await done(), null);
  if (await button("Sign in").count()) {
    await click("Sign in");
    await click("Cancel sign in");
    await button("Get started").waitFor();
    assert.equal(await done(), null);
    console.log("PASS sign-in cancellation");
  }
  await click("Get started");
  await step(1);
  const touch = await page.context().newCDPSession(page);
  for (let x = 265; x > 40; x -= 15) {
    await touch.send("Input.dispatchTouchEvent", {
      type: x === 265 ? "touchStart" : "touchMove", touchPoints: [{ x, y: 180 }],
    });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await step(2);
  await go("/");
  await step(2);
  await click("Back");
  await step(1);
  await click("Next");
  await click("Next");
  await step(3);
  await click("Explore on my own");
  await home();
  assert.equal(await done(), "1");
  await go("/");
  await home();
  await page.getByRole("tab", { name: "You" }).click();
  await click("Replay introduction");
  await step(1);
  await click("Skip");
  await button("Replay introduction").waitFor();
  assert.equal(await done(), "1");
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem("aaroh.suvidha.v1")).largeText));
  console.log("PASS resume, completion, returning user, replay and settings");
  for (let n = 0; n <= 3; n++) {
    await page.evaluate(() => localStorage.removeItem("aaroh.onboarding_done"));
    await go("/");
    if (n) await click("Get started");
    for (let i = 1; i < n; i++) await click("Next");
    await click("Skip");
    await home();
    assert.equal(await done(), "1");
  }
  await page.evaluate(() => localStorage.removeItem("aaroh.onboarding_done"));
  await go("/search");
  await button("Search").waitFor();
  await go("/sso-callback");
  await page.getByText("Finishing sign-in").waitFor();
  assert.equal(await done(), null);
  await go("/");
  await click("Continue as guest");
  await home();
  assert.equal(await done(), "1");
  assert.deepEqual(errors, []);
  console.log("PASS all skips, deep links, callback and guest");
} catch (error) {
  console.error(page.url(), (await page.locator("body").innerText()).slice(0, 160));
  throw error;
} finally {
  await browser.close();
}
