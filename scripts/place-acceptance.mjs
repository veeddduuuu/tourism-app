import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({
  baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 320, height: 844 }, reducedMotion: "reduce", permissions: [],
});
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const id = "7fbb4af3-2850-41cc-92b4-92ed6240f971";
const go = path => page.goto(path, { waitUntil: "domcontentloaded" });
const button = name => page.getByRole("button", { name, exact: true }).filter({ visible: true });
const tab = name => page.getByRole("tab", { name, exact: true }).click();
const see = text => page.getByText(text).filter({ visible: true }).first().waitFor({ timeout: 60000 });
const shot = async name => {
  if (process.env.PLACE_EVIDENCE) await page.screenshot({ path: process.env.PLACE_EVIDENCE + "/" + name + "-320-check-after.png" });
};
const safe = async () => assert.doesNotMatch(await page.locator("body").innerText(), /\/api\/|localhost|network request|fetch failed|http [45]\d\d/i);
try {
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, "getVoices", { value: () => [] });
  });
  await go("/place-view?id=" + id);
  await button("Use my location").click();
  await see("Location permission is off");
  await button("Directions in Google Maps ↗").waitFor();
  await shot("gps-denied");
  console.log("PASS denied GPS leaves external directions available");

  await go("/place-view");
  await see("We couldn’t find this place");
  await button("Back").waitFor();
  await button("Search India").click();
  await page.waitForURL(/\/search/);
  await go("/destination/00000000-0000-4000-8000-000000000000");
  await see("We couldn’t find this place");
  await button("Back").waitFor();
  await safe();
  await shot("missing");
  console.log("PASS missing place and compass exits");

  await page.route("**/api/ai/place-hub**", route => route.abort("internetdisconnected"));
  await page.route("**/api/ai/place-chat", route => route.abort("internetdisconnected"));
  await go("/place-hub?city=Agra&place=Taj%20Mahal");
  await tab("Food");
  await button("Try again").waitFor();
  await safe();
  await shot("offline");
  await tab("Sthanik Gyaan");
  await button("Local customs").click();
  const draft = page.getByLabel("Local question", { exact: true });
  const question = await draft.inputValue();
  assert.match(question, /Taj Mahal/);
  await button("Send").click();
  await button("Try again").click();
  await see("The AI guide couldn’t answer");
  await tab("Nearby");
  await tab("Sthanik Gyaan");
  assert.equal(await draft.inputValue(), question);
  await safe();
  console.log("PASS offline guide and AI question retry without losing context");

  await go("/story?state=Rajasthan");
  await see("Read aloud");
  const story = await page.locator("body").innerText();
  const excerpt = story.split("\n").sort((a,b) => b.length - a.length)[0].slice(0,65);
  await button("Read aloud").click();
  await see("Audio is unavailable on this device");
  await see(excerpt);
  await shot("no-voice");
  assert.deepEqual(errors, []);
  console.log("PASS unavailable speech leaves story readable");
} finally { await browser.close(); }
