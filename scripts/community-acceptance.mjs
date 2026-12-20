import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({
  baseURL: process.env.DEMO_WEB_URL || "http://localhost:8082",
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const button = name => page.getByRole("button", { name, exact: true });
const heading = name => page.getByRole("heading", { name, exact: true });
const textbox = name => page.getByRole("textbox", { name, exact: true });
const evidence = process.env.COMMUNITY_EVIDENCE;
const before = process.env.COMMUNITY_BEFORE_URL;
const api = process.env.COMMUNITY_API?.replace(/\/$/, "");
const catalog = process.env.COMMUNITY_CATALOG_API?.replace(/\/$/, "");

async function passToBackend(route, base = api) {
  if (!base) return route.continue();
  const url = new URL(route.request().url());
  const response = await route.fetch({ url: base + url.pathname.replace(/^\/api/, "") + url.search });
  return route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
}
async function shot(id, suffix) {
  if (evidence) await page.screenshot({ path: `${evidence}/${id}-${suffix}.png`, fullPage: true });
}
async function captureBefore(id, slug) {
  if (!before) return;
  await page.goto(`${before}/feature/${slug}`);
  await heading("Link not found").waitFor();
  await shot(id, "before");
}
async function openGuideEntry(name, slug) {
  await page.goto("/showcase");
  await textbox("Find a feature").fill(slug);
  await button(name).click();
  await page.waitForURL(url => url.pathname === `/feature/${slug}`);
  await heading(name).waitFor();
}

async function karigar() {
  await captureBefore("B08", "karigar");
  await openGuideEntry("Karigar Connect", "karigar");
  assert.equal(await button("Find workshops").isDisabled(), true);
  let query;
  let reply;
  await page.route("**/api/karigar/workshops?*", async route => {
    query = new URL(route.request().url()).searchParams;
    if (reply) await route.fulfill(reply);
    else await passToBackend(route);
  });
  await textbox("Workshop city").fill(" Jaipur ");
  await textbox("Craft name (optional)").fill(" Block printing ");
  const first = page.waitForResponse(response => response.url().includes("/karigar/workshops?"));
  await button("Find workshops").click();
  if (process.env.COMMUNITY_EXPECT_UNAVAILABLE === "1") {
    assert.equal((await first).status(), 503);
    await page.getByRole("alert").filter({ hasText: "temporarily unavailable" }).waitFor();
    await shot("B08", "unavailable");
  } else {
    await first;
  }
  assert.deepEqual(Object.fromEntries(query), { city: "Jaipur", craft: "Block printing" });

  // Exercise the rendering paths with controlled endpoint responses, separate from the real request.
  reply = { json: { items: [], notice: "Confirm availability directly with the artisan." } };
  if (await button("Try again").count()) await button("Try again").click();
  else {
    await textbox("Craft name (optional)").fill("");
    await button("Find workshops").click();
  }
  await page.getByText("No upcoming reviewed workshops match in Jaipur.").waitFor();
  reply = { json: {
    notice: "Confirm availability directly with the artisan.",
    items: [{
      id: "95dc8d39-3dfd-4f8a-97c4-f43ffe964dc3", city: "Jaipur", craft: "Block printing", artisan: "Artisan test listing",
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      endsAt: new Date(Date.now() + 90_000_000).toISOString(),
      source: "https://example.org/source", inquiryUrl: "https://example.org/inquiry",
    }],
  } };
  await textbox("Craft name (optional)").fill("Block printing");
  await button("Find workshops").click();
  await heading("Upcoming workshops").waitFor();
  await heading("Block printing").waitFor();
  await button("Ask Artisan test listing about availability").waitFor();
  await button("Workshop source").waitFor();
  await shot("B08", "after");
  console.log("PASS Karigar guide, filters, real API, empty results and workshop details");
}

async function dharohar() {
  const id = "7fbb4af3-2850-41cc-92b4-92ed6240f971";
  await captureBefore("B07", "dharohar");
  await openGuideEntry("Dharohar Sevak", "dharohar");
  if (catalog) await page.route(/\/api\/places(?:\/[^/?]+)?(?:\?.*)?$/, route => passToBackend(route, catalog));
  let reply;
  let requestedId;
  await page.route("**/api/dharohar/*", async route => {
    requestedId = new URL(route.request().url()).pathname.split("/").at(-1);
    if (reply) await route.fulfill(reply);
    else await passToBackend(route);
  });
  await textbox("Place name").fill("Taj Mahal");
  await button("Find places").click();
  const first = page.waitForResponse(response => response.url().includes("/api/dharohar/"));
  await button("Taj Mahal · Agra · Uttar Pradesh").click();
  if (process.env.COMMUNITY_EXPECT_UNAVAILABLE === "1") {
    assert.equal((await first).status(), 503);
    await page.getByRole("alert").filter({ hasText: "temporarily unavailable" }).waitFor();
    await shot("B07", "unavailable");
  } else {
    await first;
  }
  assert.equal(requestedId, id);
  reply = { status: 404, json: { error: "No approved project for this place" } };
  await page.goto(`/feature/dharohar?placeId=${id}`);
  await page.getByText("No approved conservation projects for this place.").waitFor();
  reply = { json: {
    placeId: id,
    projects: [{
      partner: "Conservation test listing", source: "https://example.org/project",
      reviewedAt: "2026-05-10T10:00:00Z",
      updates: [{ publishedAt: "2026-05-08T10:00:00Z", summary: "Reviewed conservation update.", source: "https://example.org/update" }],
    }],
  } };
  await page.goto(`/place-hub?id=${id}`);
  await button("Conservation projects").click();
  await heading("Conservation test listing").waitFor();
  await page.getByText("Reviewed conservation update.").waitFor();
  await button("Project source").waitFor();
  await button("Update source").waitFor();
  await shot("B07", "after");
  await button("Choose another place").click();
  await textbox("Place name").waitFor();
  console.log("PASS Dharohar guide, catalog selection, real API, empty results, updates and place hub entry");
}

async function suraksha() {
  const point = { lat: 28.6139, lng: 77.209 };
  const check = button("Check reports near me");
  await captureBefore("B06", "suraksha");
  let reply;
  let nearbyCount = 0;
  await page.route("**/api/suraksha/nearby", async route => {
    nearbyCount += 1;
    assert.deepEqual(route.request().postDataJSON(), point);
    if (reply) await route.fulfill(reply);
    else await passToBackend(route);
  });
  await openGuideEntry("Suraksha Shield", "suraksha");
  await heading("Emergency help in India").waitFor();
  assert.equal(nearbyCount, 0);
  assert.equal(await button("Send report for review").count(), 0);
  await check.click();
  await page.getByRole("alert").filter({ hasText: /Location permission is off|Couldn’t read your current location/ }).waitFor();
  assert.equal(nearbyCount, 0);

  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: point.lat, longitude: point.lng, accuracy: 15 });
  const first = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/suraksha/nearby"));
  await check.click();
  if (process.env.COMMUNITY_EXPECT_UNAVAILABLE === "1") {
    assert.equal((await first).status(), 503);
    await page.getByRole("alert").filter({ hasText: /temporarily unavailable/ }).waitFor();
    await shot("B06", "unavailable");
  } else {
    await first;
  }
  const window = { radiusM: 500, windowHours: 6, notice: "Reviewed community reports only. Coverage may be incomplete. No emergency dispatch." };
  reply = { json: { ...window, items: [] } };
  await check.click();
  await page.getByText("No reviewed report categories surfaced for this check. Coverage may be incomplete.").waitFor();
  reply = { json: { ...window, items: [{ kind: "overcharging" }, { kind: "ticket_fraud" }] } };
  await check.click();
  await page.getByText("Within 500 m · last 6 hours").waitFor();
  await page.getByText("Ticket fraud", { exact: true }).waitFor();
  await shot("B06", "after");

  if (api) {
    const response = await page.request.post(api + "/suraksha/reports", { data: { ...point, kind: "ticket_fraud", consent: true } });
    assert.equal(response.status(), 401);
  }
  const reportTestPath = process.env.COMMUNITY_REPORT_TEST_PATH;
  if (reportTestPath) {
    let sent = 0;
    await page.route("**/api/suraksha/reports", async route => {
      sent += 1;
      assert.deepEqual(route.request().postDataJSON(), { ...point, kind: "ticket_fraud", consent: true });
      await route.fulfill(sent === 1 ? { status: 503, json: { error: "Report intake unavailable" } }
        : sent === 2 ? { status: 200, json: {} }
        : { status: 202, json: { id: "abd3f185-ff21-4071-b0bc-d15fcbd16acf", status: "pending_review" } });
    });
    await page.goto(reportTestPath);
    const submit = button("Send report for review");
    assert.equal(await submit.isDisabled(), true);
    await page.getByRole("radio", { name: "Ticket fraud" }).click();
    assert.equal(await submit.isDisabled(), true);
    await page.getByRole("checkbox", { name: /^I agree/ }).click();
    assert.equal(sent, 0);
    await submit.click();
    await page.getByRole("alert").filter({ hasText: /temporarily unavailable/ }).waitFor();
    await submit.click();
    await page.getByRole("alert").filter({ hasText: /couldn’t confirm/ }).waitFor();
    await submit.click();
    await page.getByText("Report received and pending review.").waitFor();
    assert.equal(sent, 3);
    await shot("B06", "report");
    await button("Start a new report").click();
    assert.equal(await submit.isDisabled(), true);
    console.log("PASS signed-in report UI, explicit consent, retry and pending acknowledgement");
  }
  console.log("PASS Suraksha guide, location consent, real API, reviewed results and guest access");
}

const suites = { karigar, dharohar, suraksha };
try {
  const selected = process.argv.slice(2);
  for (const name of selected.length ? selected : Object.keys(suites)) await suites[name]();
  assert.deepEqual(errors, []);
} finally {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await browser.close();
}
