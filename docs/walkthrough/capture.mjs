import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const browserModule = process.env.PLAYWRIGHT_MODULE_PATH || "playwright";
const { chromium } = createRequire(import.meta.url)(browserModule);
const base = process.env.WALKTHROUGH_APP_URL || "http://localhost:8382";
const output = process.env.WALKTHROUGH_OUTPUT || "project-tracking/evidence/WALKTHROUGH-01";
const chapters = JSON.parse(await readFile(new URL("./chapters.json", import.meta.url)));
const variants = JSON.parse(await readFile(new URL("./variants.json", import.meta.url)));
const sampleTrip = JSON.parse(await readFile(new URL("../../scripts/fixtures/jaipur-trip-2026-11-05.json", import.meta.url)));

async function getCatalogId(path, filter) {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(`Catalog lookup ${path} returned ${response.status}`);
  const { data } = await response.json();
  const entry = data.find(filter) || data[0];
  if (!entry?.id) throw new Error(`Missing catalog entry at ${path}`);
  return entry.id;
}

const [festivalId, historyId] = await Promise.all([
  getCatalogId("/api/festivals?limit=50", (entry) => entry.name === "Diwali"),
  getCatalogId("/api/history?limit=50", (entry) => /taj mahal/i.test(entry.eventTitle)),
]);
const samplePaths = { "@festival": festivalId, "@history": historyId, "@trip": "private-itinerary" };
const scenes = chapters.flatMap((chapter, phase) => chapter.slice(3).map((scene, index) => {
  const [template, title] = scene.split("|");
  const path = template.replace(/@\w+/g, (token) => samplePaths[token]);
  return { id: `${phase + 1}-${index + 1}`, title, path, template };
}));

await mkdir(join(output, "screens"), { recursive: true });
const browser = await chromium.launch({ args: ["--disable-gpu"] });

async function capture(scene) {
  const context = await browser.newContext({ viewport: scene.viewport ?? { width: 430, height: 895 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const capturePath = join(output, "screens", `${scene.id}.jpg`);
  try {
    if (scene.path !== "/app-language") {
      await context.addInitScript(({ trip, seedPlan }) => {
        localStorage.setItem("aaroh.app_language", "en");
        localStorage.setItem("aaroh.onboarding_done", "1");
        if (seedPlan) localStorage.setItem("aaroh.active-trip.v1", JSON.stringify(trip));
      }, { trip: sampleTrip, seedPlan: /^(5-[126]|6-)/.test(scene.parent ?? scene.id) });
    }
    const response = await page.goto(base + scene.path, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForFunction(() => document.body.innerText.trim().length > 18, { timeout: 15000 });
    const pending = /Checking your (phrase )?account|Loading…|Loading your packing list|Checking sign-in status|Finishing sign-in|Checking the forecast and nearby indoor places/;
    try {
      await page.waitForFunction((source) => !new RegExp(source).test(document.body.innerText), pending.source, {
        timeout: scene.path.startsWith("/story") ? 27000 : 15000,
      });
    } catch (error) {
      if (error.name !== "TimeoutError") throw error;
    }
    const actions = Array.isArray(scene.open) ? scene.open : scene.open ? [scene.open] : [];
    for (const action of actions) {
      if (typeof action === "string") {
        await page.getByRole("button", { name: action, exact: true }).or(
          page.getByRole("tab", { name: action, exact: true }),
        ).first().click({ timeout: 7000 });
      } else {
        await page.getByRole("textbox", { name: action.fill, exact: true }).fill(action.value);
      }
    }
    await page.waitForTimeout(850);
    const details = await page.evaluate(() => {
      const controls = [...document.querySelectorAll("button,a,input,select,textarea,[role=button],[role=tab],[role=checkbox],[role=switch],[role=slider],[role=link]")];
      const labels = controls.flatMap((node) => {
        if (!node.getClientRects().length || node.closest("[aria-hidden=true]")) return [];
        const label = node.getAttribute("aria-label") || node.getAttribute("placeholder") || node.innerText || node.getAttribute("title");
        return label?.trim() ? [label.trim().replace(/\s+/g, " ").slice(0, 165)] : [];
      });
      return {
        text: document.body.innerText.trim().split("\n").slice(0, 22).join("\n"),
        controls: [...new Set(labels)],
        width: document.documentElement.scrollWidth,
      };
    });
    await page.screenshot({ path: capturePath, type: "jpeg", quality: 82, animations: "disabled", timeout: 12000 });
    return { ...scene, ...details, status: response?.status(), landed: new URL(page.url()).pathname, errors };
  } catch (error) {
    return { ...scene, failure: error.message, errors };
  } finally {
    await context.close();
  }
}

const alternativeScenes = variants.map(([id, parent, open, title]) => {
  const scene = scenes.find((entry) => entry.id === parent);
  if (!scene) throw new Error(`Unknown variant parent ${parent}`);
  return { ...scene, id, parent, title, open };
});
const jobs = [...scenes, ...alternativeScenes, {
  id: "desktop", path: "/", title: "Desktop Home", viewport: { width: 1360, height: 900 },
}];
const only = new Set((process.env.WALKTHROUGH_ONLY || "").split(",").filter(Boolean));
const previous = only.size ? JSON.parse(await readFile(join(output, "capture.json"))) : [];
const results = new Array(jobs.length);
let next = 0;
try {
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < jobs.length) {
      const index = next++;
      const scene = jobs[index];
      results[index] = only.size && !only.has(scene.id) ? previous.find((entry) => entry.id === scene.id) : await capture(scene);
      const result = results[index];
      console.log(result.id, result.landed ?? result.path, result.failure ?? result.errors.join("; ") ?? "");
    }
  }));
} finally {
  await writeFile(join(output, "capture.json"), JSON.stringify(results, null, 2));
  await browser.close();
}
if (results.some((result) => !result || result.failure || result.errors.length || result.status !== 200)) process.exitCode = 1;
