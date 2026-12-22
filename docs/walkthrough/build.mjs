import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const evidence = join(repo, "project-tracking/evidence");
const captureDir = process.env.WALKTHROUGH_OUTPUT || join(evidence, "WALKTHROUGH-01");
const destination = process.argv[2] || join(captureDir, "aaroh-walkthrough.html");
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
const [chapters, notes, technical, captured, html, css, js] = await Promise.all([
  json(join(here, "chapters.json")),
  json(join(here, "notes.json")),
  json(join(here, "technical.json")),
  json(join(captureDir, "capture.json")),
  readFile(join(here, "viewer.html"), "utf8"),
  readFile(join(here, "viewer.css"), "utf8"),
  readFile(join(here, "viewer.js"), "utf8"),
]);
const inventory = JSON.parse(execFileSync(process.execPath, [join(repo, "scripts/ui-inventory.mjs")], { maxBuffer: 8_000_000 }));
const routePattern = (file) => {
  const route = file.replace(/^app\//, "").replace(/\.tsx$/, "").replace(/\([^/]*\)\//g, "").replace(/(^|\/)index$/, "");
  return new RegExp(`^/${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
};
const manifest = [];
const photo = async (file, caption) => {
  const mime = file.endsWith(".png") ? "image/png" : "image/jpeg";
  const base64 = (await readFile(file)).toString("base64");
  return [caption, `data:${mime};base64,${base64}`];
};
const makeScene = async (entry, chapter, index) => {
  const id = `${chapter + 1}-${index + 1}`;
  const [template, title, entryPath, actions] = entry.split("|");
  assert.ok(actions && entryPath, `Missing instructions for ${id}`);
  const capture = captured.find((result) => result.id === id);
  assert.ok(capture && capture.template === template && !capture.failure, `Missing current capture for ${id}`);
  assert.equal(capture.status, 200);
  assert.deepEqual(capture.errors, []);
  assert.ok(capture.width <= 431, `Mobile overflow at ${id}`);
  const variants = captured.filter((variant) => variant.parent === id && !variant.failure);
  const images = await Promise.all([
    photo(join(captureDir, "screens", `${id}.jpg`), "Current local web capture"),
    ...variants.map((variant) => photo(join(captureDir, "screens", `${variant.id}.jpg`), `${variant.title} · this walkthrough`)),
    ...(notes.evidence[id] ?? []).map(([caption, file]) => photo(
      file === "@desktop" ? join(captureDir, "screens/desktop.jpg") : join(evidence, file), caption,
    )),
  ]);
  return { id, chapter, title, path: capture.path, landed: capture.landed, entryPath, actions, images, controls: [...new Set([capture, ...variants].flatMap((result) => result.controls))], detail: notes.details[id] };
};
const scenes = (await Promise.all(chapters.map((chapter, phase) =>
  Promise.all(chapter.slice(3).map((entry, index) => makeScene(entry, phase, index))),
))).flat();
const files = inventory.routes.filter((file) => !file.endsWith("_layout.tsx"));
for (const file of files) {
  const pattern = routePattern(file);
  const matching = scenes.filter((scene) => pattern.test(scene.path.split("?")[0]));
  assert.ok(matching.length, `No presentation scene for ${file}`);
  manifest.push([file, matching.map((scene) => scene.id)]);
}
const ids = new Set([...scenes.map((scene) => scene.id), "technical"]);
for (const id of [...notes.pitch, ...Object.keys(notes.details), ...Object.keys(notes.evidence)]) {
  assert.ok(ids.has(id), `Unknown scene ${id}`);
}

const data = {
  scenes,
  chapters: chapters.map((chapter) => chapter.slice(0, 3)),
  pitch: notes.pitch,
  technical, manifest,
  components: inventory.components.map(({ file, reachable }) => [file, reachable]),
  controls: inventory.controls.map(({ file, line, element, props }) => [file, line, element, props]),
};
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, html.replace("/* STYLES */", () => css)
  .replace("/* SCRIPT */", () => js)
  .replace("__WALKTHROUGH_DATA__", () => JSON.stringify(data).replaceAll("<", "\\u003c")));
console.log(`${scenes.length} screen stops, ${files.length} route files, ${data.controls.length} source UI entries, ${scenes.reduce((sum, scene) => sum + scene.images.length, 0)} embedded captures`);
console.log(destination);
