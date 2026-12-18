import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 320, height: 844 }, reducedMotion: "reduce" });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const button = name => page.getByRole("button", { name, exact: true }).filter({ visible: true });
const click = name => button(name).click();
const see = text => page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor();
const search = page.getByRole("textbox", { name: "Search dishes" });
const shot = async name => {
  if (process.env.CULTURE_EVIDENCE) await page.screenshot({ path: process.env.CULTURE_EVIDENCE + "/" + name + "-320-check-after.png" });
};
async function signInReturn(path, label) {
  await click(label);
  await page.waitForURL(/\/login\?/);
  assert.equal(new URL(page.url()).searchParams.get("next"), path);
  await click("Continue as Guest");
  await page.waitForURL(url => url.pathname === path);
  await button(label).waitFor();
}
try {
  await go("/food");
  await click("Vegetarian dishes");
  await search.fill("Pav Bhaji");
  await click(/^Pav Bhaji,/);
  await click("Ingredients");
  assert.equal(await button("Double quantities").count(), 0);
  await click("Ingredients");
  await click("Double quantities");
  await see("Amounts multiplied by 2.");
  await page.getByText(/500 g potatoes/).first().waitFor();
  await click("Step by step");
  await click("Next step");
  await see("Step 2 of 4");
  await shot("recipe-guided");
  await click("Back");
  assert.equal(await search.inputValue(), "Pav Bhaji");
  assert.equal(await button("Vegetarian dishes").getAttribute("aria-pressed"), "true");
  console.log("PASS food search, diet, portions, guided steps and Back");

  await go("/food/9851a17f-c6b9-404c-9a42-645a7a525b34");
  await see("No recipe details for this dish yet.");
  assert.equal(await button("Double quantities").count(), 0);
  await page.waitForTimeout(1000);
  await shot("missing-recipe");
  await click("Browse dishes");
  await page.waitForURL(/\/food$/);
  console.log("PASS missing recipe and return to dishes");

  await go("/festivals");
  await click("October");
  await click(/^Diwali,/);
  await see("Exact dates are unconfirmed. Check with the organiser before planning travel.");
  assert.equal(await button(/Plan a trip/).count(), 0);
  await click("Back");
  assert.equal(await button("October").getAttribute("aria-pressed"), "true");
  await click(/^Diwali,/);
  await page.waitForURL(/\/festival\//);
  await signInReturn(new URL(page.url()).pathname, "Sign in to set a reminder");
  await click("Back");
  await page.waitForURL(/\/festivals$/);
  await click("My festival reminders");
  await signInReturn("/reminders", "Sign in");
  console.log("PASS month retention, seasonal dates and signed-out reminder return paths");

  await page.route("**/api/festivals?**", route => route.abort("internetdisconnected"));
  await go("/festivals");
  await click("October");
  await button("Try again").waitFor();
  assert.equal(await page.getByRole("alert").count(), 1);
  assert.doesNotMatch(await page.locator("body").innerText(), /\/api\/|localhost|database|HTTP [45]/i);
  await shot("calendar-offline");
  await page.unroute("**/api/festivals?**");
  await click("Try again");
  await button(/^Diwali,/).waitFor();
  await click("All months");
  await click("Choose region");
  await page.getByRole("textbox", { name: "Find a state or territory" }).fill("Punj");
  await click("State: Punjab");
  await button(/^Baisakhi,/).waitFor();
  await page.addStyleTag({ content: '[dir="auto"]{font-size:200%!important;line-height:1.5!important}' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
  assert.deepEqual(errors, []);
  console.log("PASS one offline error, retry, festival region and enlarged text");
} catch (error) {
  console.error(page.url(), (await page.locator("body").innerText()).slice(0,350), errors);
  throw error;
} finally { await browser.close(); }
