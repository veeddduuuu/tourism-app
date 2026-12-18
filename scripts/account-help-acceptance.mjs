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
page.on("request", request => {
  if (request.url().includes("/telemetry/")) errors.push("Unexpected telemetry request");
});
try {
  await go("/diagnostics");
  const consent = page.getByLabel("Share usage data");
  for (const state of ["on", "off"]) {
    await consent.click();
    await page.getByText(/Saved on this device/).waitFor();
    await page.reload();
    await page.getByText("Sharing " + state, { exact:true }).waitFor();
  }
  await go("/login?next=/welcome?finish=1");
  await button("Cancel sign in").waitFor();
  await click("Cancel sign in");
  await button("Get started").waitFor();
  await go("/register?next=/trips");
  await button("Continue as Guest").waitFor();
  assert.doesNotMatch(await page.locator("body").innerText(), /Clerk|EXPO_PUBLIC|backend/i);
  await click("Continue as Guest");
  await page.waitForURL("**/trips");
  await go("/sso-callback");
  await click("Back to sign-in");
  await page.waitForURL("**/login");
  await go("/guide-selector");
  await click("Continue with Aarohi");
  await page.waitForURL("**/state-selector");
  await go("/credits");
  await button("Read license ↗").waitFor();
  assert.equal(await page.getByRole("button",{name:"Read license ↗"}).count(), 6);
  assert.deepEqual(errors, []);
  console.log("PASS consent restart, cancellation, guest trip return, callback recovery, guide and photo credits");
} finally {
  await browser.close();
}
