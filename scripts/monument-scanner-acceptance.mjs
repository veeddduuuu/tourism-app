import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({
  baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 390, height: 844 }, reducedMotion: "reduce", permissions: [],
});
const id = "7fbb4af3-2850-41cc-92b4-92ed6240f971";
const placeView = "/place-view?id=" + id;
const evidence = process.env.D20_EVIDENCE;
const before = process.env.D20_BEFORE_URL;
const catalogURL = process.env.D20_CATALOG_API?.replace(/\/$/, "");
const recognitionAPI = process.env.D20_RECOGNITION_API?.replace(/\/$/, "");
const requests = [];
const errors = [];
const button = name => page.getByRole("button", { name, exact: true });
const heading = name => page.getByRole("heading", { name, exact: true });
const photo = page.getByLabel("Selected monument photo");
const shot = async suffix => {
  if (evidence) await page.screenshot({ path: `${evidence}/D20-${suffix}.png`, fullPage: true });
};
const tajPhoto = fileURLToPath(new URL("../apps/frontend/assets/images/curated/taj_today.jpg", import.meta.url));

async function choosePhoto(action, file, capture) {
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    button(action).click(),
  ]);
  assert.equal(await picker.element().getAttribute("capture"), capture);
  await picker.setFiles(file);
  await photo.waitFor();
}

try {
  page.on("pageerror", error => errors.push(error.message));
  if (catalogURL) {
    // Use real catalog data even when the development API cannot reach the catalog DB.
    await page.route(/\/api\/(?:places\/[^/?]+|cities)(?:\?.*)?$/, async route => {
      const apiPath = new URL(route.request().url()).pathname.replace(/^\/api/, "");
      const response = await route.fetch({ url: catalogURL + apiPath });
      await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
    });
  }

  if (before) {
    await page.goto(before + placeView);
    await heading("Distance and direction").waitFor();
    assert.equal(await button("Scan a monument").count(), 0);
    await shot("before");
  }

  let reply = undefined;
  await page.route("**/api/ai/monument", async route => {
    if (route.request().method() !== "POST") return route.continue();
    requests.push(route.request().postDataJSON());
    if (!reply) {
      if (!recognitionAPI) return route.continue();
      const response = await route.fetch({ url: recognitionAPI + "/ai/monument" });
      return route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
    }
    // Controlled responses exercise each UI branch independently of the vision provider.
    await route.fulfill(reply);
  });

  await page.goto(placeView);
  await heading("Distance and direction").waitFor();
  await shot("after");
  await button("Use my location").click();
  await page.getByText(/Location permission is off/).waitFor();
  await button("Directions in Google Maps ↗").waitFor();
  await button("Scan a monument").click();
  await heading("Scan in Agra").waitFor();
  await shot("scanner");

  await choosePhoto("Choose photo", tajPhoto, null);
  assert.equal(requests.length, 0);
  await shot("preview");
  const recognition = page.waitForResponse(response =>
    response.url().endsWith("/api/ai/monument") && response.request().method() === "POST");
  await button("Scan photo").click();
  if (process.env.D20_EXPECT_UNAVAILABLE === "1") {
    assert.equal((await recognition).status(), 503);
    await page.getByRole("alert").filter({ hasText: "Photo recognition is unavailable" }).waitFor();
  } else {
    const response = await recognition;
    assert.ok([200, 502, 503].includes(response.status()), `Unexpected status ${response.status()}`);
  }
  const { consent, city, jpeg } = requests[0];
  assert.deepEqual({ consent, city }, { consent: true, city: "Agra" });
  assert.ok(jpeg.length <= 2_800_000);
  const bytes = Buffer.from(jpeg, "base64");
  assert.equal(bytes.toString("base64"), jpeg);
  assert.deepEqual([...bytes.subarray(0, 3)], [255, 216, 255]);
  assert.deepEqual([...bytes.subarray(-2)], [255, 217]);
  assert.equal(bytes.includes(Buffer.from("Exif\0\0")), false);
  console.log("PASS explicit consent and JPEG accepted by the real backend");

  await button("Remove photo").click();
  await photo.waitFor({ state: "detached" });
  assert.equal(await button("Scan photo").count(), 0);
  const png = await readFile(new URL("../apps/frontend/assets/images/aaroh-mark.png", import.meta.url));
  await choosePhoto("Take photo", { name: "example.png", mimeType: "image/png", buffer: png }, "environment");
  assert.equal(requests.length, 1);
  reply = { json: { status: "unknown", items: [] } };
  await button("Scan photo").click();
  await page.getByText(/No confident catalog match in Agra/).waitFor();
  assert.match(requests[1].jpeg, /^\/9j\//);
  await button("Search by name").click();
  await heading("Search India").waitFor();
  await page.goBack();
  await heading("Scan in Agra").waitFor();
  assert.equal(await photo.count(), 0);
  console.log("PASS camera chooser hint, PNG conversion, unknown result, manual search and cleanup");

  await choosePhoto("Choose photo", tajPhoto, null);
  reply = { status: 502, json: { error: "Image analysis failed" } };
  await button("Scan photo").click();
  await page.getByText(/The scan couldn’t finish/).waitFor();
  await photo.waitFor();
  reply = { json: { status: "confirm", items: [
    { id, name: "Taj Mahal", brief: null, source: null },
    { id: "2466ca9c-17a9-4fae-abfe-44ad00cbbb67", name: "Agra Fort", brief: null, source: null },
  ] } };
  await button("Scan photo").click();
  await heading("Possible matches").waitFor();
  await button("Open Agra Fort").waitFor();
  await shot("matches");
  await button("Open Taj Mahal").click();
  await page.waitForURL(url => url.pathname === "/place-hub" && url.searchParams.get("id") === id);
  await heading("Taj Mahal").waitFor();
  await button("Scan a monument").click();
  await heading("Scan in Agra").waitFor();
  assert.equal(await photo.count(), 0);
  console.log("PASS retry, ambiguous match selection and catalog handoff");

  await page.goto("/scanner");
  await page.getByRole("textbox", { name: "Find the city in your photo", exact: true }).fill("Agra");
  await button("Agra, Uttar Pradesh").click();
  await heading("Scan in Agra").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS standalone city search");
} finally {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await browser.close();
}
