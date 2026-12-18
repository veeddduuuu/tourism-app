// Run with an isolated browser and real catalog, listings and weather endpoints.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const p = await b.newPage({
  reducedMotion: "reduce",
  baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
});
await p.addInitScript(() => localStorage.setItem("aaroh.onboarding_done", "1"));
const go = (path) => p.goto(path, { waitUntil: "domcontentloaded" });
const shot = async (name) => {
  if (process.env.BROWSER_EVIDENCE_DIR)
    await p.screenshot({ path: process.env.BROWSER_EVIDENCE_DIR + "/" + name + "-390-guest-after.png" });
};
const button = (name) => p.getByRole("button", { name, exact: typeof name === "string" });
p.setDefaultTimeout(25000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await p.setViewportSize({ width: 390, height: 844 });
const click = (name) => button(name).first().click();
const see = (name) =>
  p
    .getByText(name, { exact: typeof name === "string" })
    .filter({ visible: true })
    .first()
    .waitFor();
await p.route("**/api/**", async (r) => {
  const u = new URL(r.request().url());
  if (!/\/api\/(places|cities|catalog|listings|weather)/.test(u.pathname)) return r.abort();
  try {
    const resp = await p.request.get(
      (u.pathname === "/api/weather"
        ? process.env.WEATHER_ORIGIN || u.origin
        : process.env.CATALOG_ORIGIN || u.origin) +
        u.pathname +
        u.search,
      { timeout: 21000 },
    );
    console.log(u.pathname, resp.status());
    await r.fulfill({ response: resp, headers: { ...resp.headers(), "access-control-allow-origin": "*" } });
  } catch {
    await r.abort().catch(() => {});
  }
});
try {
  await go("/listings");
  await p.getByLabel("City", { exact: true }).fill("Jaipur");
  await click("Search hotels by city");
  await button("Directions").first().waitFor();
  await shot("loaded");
  assert.ok((await button("Directions").first().boundingBox()).y < 844);
  await click("Filters · 0");
  await shot("filters");
  await p.getByText("10 km", { exact: true }).click();
  await click("Apply filters");
  await click("Filters · 1");
  await click("Reset");
  await click("Apply filters");
  await button("Filters · 0").waitFor();
  await p.getByRole("tab", { name: "Food" }).click();
  await click("Clear city");
  console.log("PASS Nearby");
  await go("/translate");
  await p.getByLabel(/Text to translate/).fill("Hello");
  await click("Swap languages");
  assert.equal(await p.getByLabel(/Text to translate/).inputValue(), "Hello");
  await click("Pocket phrasebook");
  await p.getByLabel("Search offline phrases").fill("water");
  await shot("phrases");
  console.log("PASS translate");
  await go("/weather");
  await p.getByLabel("Find a forecast city").fill("Jaipur");
  await click(/Jaipur/);
  await see(/India time/);
  await shot("forecast");
  console.log("PASS weather");
  await go("/offline");
  await click("Download Rajasthan");
  await button("Remove Rajasthan").waitFor();
  await p.context().setOffline(true);
  await p.getByLabel("Search offline snapshot").fill("Hawa Mahal");
  await see("Hawa Mahal");
  await shot("pack");
  await click("Remove Rajasthan");
  await click("Confirm removal");
  await see(/No snapshots yet/);
  assert.deepEqual(errors, []);
  console.log("PASS offline");
} finally {
  await b.close();
}
