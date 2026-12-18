import assert from "node:assert/strict";
import { createReadStream } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve, sep } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = process.env.DEMO_WEB_URL || "http://localhost:8082";
const output = resolve(process.env.BROWSER_EVIDENCE_DIR || "project-tracking/evidence/ui-redesign");
const fixture = JSON.parse(await readFile(new URL("./fixtures/jaipur-trip-2026-11-05.json", import.meta.url), "utf8"));
const palace = "dc74ef89-3076-44ec-9c3d-961ffc6373ff";
const places = [...new Map(fixture.itinerary.days.flatMap((day) => day.stops)
  .filter((stop) => stop.from_catalog && stop.place_id)
  .map((stop) => [stop.place_id, {
    id: stop.place_id, name: stop.name, cityName: "Jaipur", stateName: "Rajasthan",
    category: "Heritage", lat: null, lng: null, rating: null, images: [], timings: null,
    entryFee: stop.place_id === palace ? 0 : null,
  }])).values()];
const screens = [
  ["/", "home", "Explore destinations"],
  ["/itinerary", "itinerary", "Trip details"],
  ["/my-trips", "my-trips", "My Trips"],
  [`/destination/${palace}`, "destination", "Plan your visit"],
  ["/wishlist", "wishlist", "Saved places"],
  ["/place-hub?city=Jaipur", "place-hub", "Places nearby"],
];

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addInitScript((trip) => {
  localStorage.setItem("aaroh.onboarding_done", "1");
  if (!localStorage.getItem("aaroh.active-trip.v1")) {
    localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(trip));
  }
}, fixture);
const page = await context.newPage();
// Keep the responsive matrix independent of API rate limits and the story provider.
await page.route((url) => /\/api\/places(?:\/|$)/.test(url.pathname), async (route) => {
  const url = new URL(route.request().url());
  const id = url.pathname.split("/").at(-1);
  const ids = url.searchParams.get("ids")?.split(",");
  const selected = ids ? places.filter((place) => ids.includes(place.id)) : places;
  const headers = { "access-control-allow-origin": "*" };
  if (id === "nearby") {
    await route.fulfill({ json: { data: [] }, headers });
  } else if (id === "places") {
    await route.fulfill({ json: { data: selected, page: 1, total: selected.length, limit: 40 }, headers });
  } else {
    const place = places.find((record) => record.id === id);
    await route.fulfill(place ? { json: place, headers } : { status: 404, json: { error: "Fixture place unavailable" }, headers });
  }
});
await page.route((url) => url.pathname.endsWith("/api/ai/place-hub"), (route) => route.fulfill({
  status: 503, json: { error: "Story provider unavailable in this test" }, headers: { "access-control-allow-origin": "*" },
}));
const checks = [];
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const button = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const text = (label) => page.getByText(label, { exact: true }).filter({ visible: true }).first();
const open = (path) => page.goto(base + path, { waitUntil: "domcontentloaded" });
await mkdir(output, { recursive: true });

try {
  await page.clock.setFixedTime(new Date("2026-11-12T21:00:00Z"));
  await open("/itinerary");
  const dayTwo = page.getByRole("tab", { name: /Day 2/ });
  await dayTwo.waitFor();
  assert.equal(await dayTwo.getAttribute("aria-selected"), "true", "India date opens Day 2");
  await open("/place-hub?city=Jaipur");
  await button("Next place").focus();
  await page.keyboard.press("Enter");
  assert.equal(await button("Previous place").isEnabled(), true);
  await button("View all places").click();
  await button("Show carousel").waitFor();
  await button("View details for Hawa Mahal").click();
  await page.waitForURL(`**/destination/${palace}`);
  await text("Plan your visit").waitFor();
  await text("Listed entry fee · Free").waitFor();
  await text("Opening hours unavailable").waitFor();
  await button("Save on this device").click();
  await button("Remove from device wishlist").waitFor();
  await open("/wishlist");
  await text("Hawa Mahal").waitFor();
  await open("/my-trips");
  await button("Jaipur Open current itinerary").click();
  await dayTwo.waitFor();
  checks.push({ flow: "India-date selection, keyboard carousel, place details, wishlist and reopen" });
  await open("/place-hub?city=Jaipur");
  await text("Places nearby").waitFor();
  checks.push({ flow: "Nearby catalog fixture renders while the story provider is unavailable" });

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    for (const [path, slug, ready] of screens) {
      await open(path);
      await text(ready).waitFor({ timeout: 30000 });
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(scrollWidth <= width + 1, `${slug} at ${width}: document width ${scrollWidth}`);
      if (slug === "itinerary") {
        const day = await dayTwo.boundingBox();
        assert.ok(day && day.height <= 100, `Day tab should fit its text at ${width}px`);
      }
      if (width === 390 || width === 1440) await page.screenshot({ path: join(output, `${slug}-${width}.png`) });
      checks.push({ screen: slug, width, scrollWidth });
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [path, slug, ready] of screens) {
    await open(path);
    await text(ready).waitFor();
    await page.addStyleTag({ content: '[dir="auto"] { font-size: 200% !important; line-height: 1.5 !important; }' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 321), `${slug}: large text overflows at 320px`);
    checks.push({ screen: slug, width: 320, largeText: true, reducedMotion: true });
  }

  if (process.env.UI_BEFORE_EXPORT && process.env.UI_AFTER_EXPORT) {
    const samples = {};
    for (const [key, folder] of [["before", process.env.UI_BEFORE_EXPORT], ["after", process.env.UI_AFTER_EXPORT]]) {
      const server = await serveExport(folder);
      try {
        samples[key] = {};
        for (const [path, label, ready] of screens.slice(0, 2)) {
          const durations = [];
          for (let attempt = 0; attempt < 3; attempt++) {
            const timingContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
            await timingContext.addInitScript((trip) => localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(trip)), fixture);
            const timingPage = await timingContext.newPage();
            const start = performance.now();
            await timingPage.goto(`http://127.0.0.1:${server.address().port}${path}`, { waitUntil: "domcontentloaded" });
            await timingPage.getByText(ready, { exact: true }).first().waitFor({ timeout: 30000 });
            durations.push(Math.round(performance.now() - start));
            await timingContext.close();
          }
          samples[key][label] = durations;
        }
      } finally {
        server.close();
      }
    }
    checks.push({ timing: samples, note: "Milliseconds from navigation to visible heading in fresh contexts, local static exports" });
  }
  assert.deepEqual(errors, [], "browser runtime errors");
} finally {
  await browser.close();
  await writeFile(join(output, "results.json"), JSON.stringify({ checks, errors, base }, null, 2));
}
console.log(`Completed ${checks.length} UI checks. Evidence: ${output}`);

async function serveExport(directory) {
  const root = resolve(directory);
  const mime = { ".html": "text/html", ".js": "text/javascript", ".ttf": "font/ttf", ".png": "image/png", ".jpg": "image/jpeg" };
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
      const candidate = resolve(root, "." + pathname);
      if (candidate !== root && !candidate.startsWith(root + sep)) {
        response.writeHead(404).end();
        return;
      }
      const info = await stat(candidate).catch(() => null);
      const file = info?.isFile() ? candidate : join(root, "index.html");
      response.setHeader("Content-Type", mime[extname(file)] ?? "application/octet-stream");
      createReadStream(file).on("error", () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(400).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return server;
}
