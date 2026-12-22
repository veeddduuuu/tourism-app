"use strict";
const data = JSON.parse(document.getElementById("walkthrough-data").textContent);
const scenes = new Map(data.scenes.map((scene) => [scene.id, scene]));
const all = [...scenes.keys(), "technical"];
const live = "https://tourism-app-1xve.onrender.com";
const root = document.getElementById("scene");
const sidebar = document.getElementById("chapters");
const dialog = document.getElementById("zoom");
const zoomImage = document.getElementById("zoom-image");
const previous = document.getElementById("previous");
const next = document.getElementById("next");
const progress = document.getElementById("progress");
const position = document.getElementById("position");
const fullMode = document.getElementById("full-mode");
const pitchMode = document.getElementById("pitch-mode");
const indexMode = document.getElementById("index-mode");
let order = all;
let active = "";
let lastScene = "1-1";
let activeImage = 0;

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function link(text, href, className) {
  const element = node("a", text, className);
  element.href = href;
  if (href.startsWith("https://")) {
    element.target = "_blank";
    element.rel = "noopener";
  }
  return element;
}

function button(text, action, label) {
  const element = node("button", text);
  element.type = "button";
  if (label) element.setAttribute("aria-label", label);
  element.addEventListener("click", action);
  return element;
}

function heading(kicker, title, subtitle) {
  const group = node("header");
  const h1 = node("h1", title);
  h1.id = "scene-title";
  group.append(node("p", kicker, "kicker"), h1, node("p", subtitle, "subtitle"));
  return group;
}

function list(items, className) {
  const result = node("ul", null, className);
  for (const item of items) result.append(node("li", item));
  return result;
}

function panel(title, paragraphs, kind = "") {
  const result = node("section", null, `panel ${kind}`);
  result.append(node("h2", title), ...paragraphs.map((content) => node("p", content)));
  return result;
}

function displayPhoto(scene) {
  const figure = node("figure", null, "visual");
  const image = node("img");
  const caption = node("figcaption");
  const enlarge = button(null, () => {
    zoomImage.src = image.src;
    zoomImage.alt = image.alt;
    dialog.showModal();
  }, "Enlarge screenshot");
  enlarge.className = "image-button";
  enlarge.append(image);
  const options = node("div", null, "photo-options");
  const selectors = scene.images.map(([label], index) => button(index ? label.split(" · ").slice(0, label.startsWith("Planner · ") ? 2 : 1).join(" · ") : "Current screen", () => {
    activeImage = index;
    updatePhoto();
  }, label));
  function updatePhoto() {
    const [label, resource] = scene.images[activeImage];
    image.src = resource;
    image.alt = `${scene.title} — ${label}`;
    caption.textContent = `${label} · select image to enlarge`;
    selectors.forEach((selector, index) => selector.setAttribute("aria-pressed", String(index === activeImage)));
  }
  if (selectors.length > 1) {
    options.append(...selectors);
    figure.append(options);
  }
  figure.append(enlarge, caption);
  updatePhoto();
  return figure;
}

function renderScreen(scene) {
  const [chapter, , narration] = data.chapters[scene.chapter];
  const body = node("div", null, "scene-grid");
  const notes = node("div", null, "notes");
  const steps = panel("On screen", [scene.entryPath, scene.actions]);
  steps.children[1].className = "path";
  steps.append(node("p"));
  steps.lastChild.append(link("Open the live route ↗", live + scene.path));
  if (scene.landed !== scene.path.split("?")[0]) {
    steps.append(node("p", `The captured route redirects to ${scene.landed}.`, "tag"));
  }
  notes.append(steps);
  if (scene.detail) notes.append(panel(scene.detail[0], [scene.detail[1]], "say"));
  notes.append(panel("Presenter cue", [narration]));

  const menu = node("details", null, "panel");
  menu.append(node("summary", `Rendered controls · ${scene.controls.length}`));
  if (scene.controls.length) menu.append(list(scene.controls, "control-list"));
  menu.append(node("p", "Controls from the captured state. Search the source index for other states, shared components and platform branches.", "subtitle"), link("Open routes & controls →", "#index"));
  notes.append(menu);
  body.append(displayPhoto(scene), notes);
  root.append(heading(`Chapter ${scene.chapter + 1} · ${chapter}`, scene.title, data.chapters[scene.chapter][1]), body);
}

function renderTechnical() {
  root.append(heading("Chapter 10 · Presenter briefing", "Architecture, costs & readiness", "Catalog footprint, implementation and demo evidence"));
  const metrics = node("div", null, "metrics");
  for (const [value, label] of data.technical.metrics) {
    const stat = node("div", null, "metric");
    stat.append(node("strong", value), document.createTextNode(label));
    metrics.append(stat);
  }
  root.append(metrics);
  const grid = node("div", null, "tech-grid");
  for (const [title, paragraphs] of data.technical.sections) grid.append(panel(title, paragraphs, title.startsWith("Release") ? "say" : ""));
  root.append(grid);
  const sources = node("details", null, "panel sources");
  sources.append(node("summary", "Sources and live checks"));
  const links = node("ul", null, "control-list");
  for (const [title, url] of data.technical.links) {
    const item = node("li");
    item.append(link(title + " ↗", url));
    links.append(item);
  }
  sources.append(links);
  root.append(sources);
}

function renderIndex() {
  root.append(heading("Appendix · Source and browser audit", "Routes & controls", "Find buttons, fields, menus, state variants and source locations."));
  const summary = node("p", `${data.manifest.length} screen route files · ${data.components.length} component files · ${data.controls.length} source UI entries`, "subtitle");
  const label = node("label", "Search screens, labels, handlers or source files");
  label.htmlFor = "control-search";
  const search = node("input");
  search.type = "search";
  search.id = "control-search";
  search.placeholder = "Try save, rain, mic or packing";
  const results = node("div", null, "index-results");
  const searchPanel = node("section", null, "panel sources");
  searchPanel.append(label, search, node("p", "The source index includes conditional controls and JSX labels. Rendered labels for each captured state appear on its screen. Source entries show file and line from the audited worktree.", "subtitle"));
  root.append(summary, searchPanel, results);
  const groups = new Map();
  for (const row of data.controls) {
    const [file] = row;
    if (!groups.has(file)) groups.set(file, []);
    groups.get(file).push(row);
  }

  function update() {
    const query = search.value.trim().toLowerCase();
    const includes = (...entries) => entries.flat().join(" ").toLowerCase().includes(query);
    results.replaceChildren();
    const matches = data.manifest.filter(([file, ids]) => includes(file, ids.map((id) => {
      const scene = scenes.get(id);
      return [scene.title, scene.path, scene.entryPath, scene.controls.join(" ")].join(" ");
    })));
    const map = fileDetails("Screen routes", matches.length, true);
    for (const [file, ids] of matches) {
      const line = node("div");
      line.append(node("code", file), document.createTextNode(" · "));
      for (const id of ids) line.append(link(scenes.get(id).title, `#${id}`, "scene-link"));
      map.append(line);
    }
    results.append(map);

    for (const [file, entries] of groups) {
      const found = entries.filter((row) => includes(...row));
      if (!found.length) continue;
      const details = fileDetails(file, found.length);
      details.addEventListener("toggle", () => {
        if (!details.open || details.childElementCount > 1) return;
        details.append(list(found.map(([, line, tag, props]) => `L${line} · ${tag} · ${props.join("  |  ")}`), "control-list"));
      });
      results.append(details);
    }
    const components = data.components.filter(([file]) => includes(file));
    const componentList = fileDetails("Component inventory", components.length);
    componentList.append(list(components.map(([file, reachable]) => `${file} · ${reachable ? "linked by static imports" : "outside the static route graph"}`), "control-list"));
    results.append(componentList);
  }
  function fileDetails(name, count, open = false) {
    const details = node("details");
    details.open = open;
    details.append(node("summary", `${name} · ${count}`));
    return details;
  }
  search.addEventListener("input", update);
  update();
}

function renderSidebar(id) {
  const current = scenes.get(id)?.chapter ?? data.chapters.length - 1;
  sidebar.replaceChildren();
  data.chapters.forEach(([title], chapter) => {
    const visible = data.scenes.filter((scene) => scene.chapter === chapter && order.includes(scene.id));
    const final = chapter === data.chapters.length - 1;
    if (!visible.length && !final) return;
    const details = node("details");
    details.open = chapter === current;
    details.append(node("summary", title));
    const items = final ? [{ id: "technical", title: "Models, costs & readiness" }, { id: "index", title: "Routes & controls" }] : visible;
    for (const scene of items) {
      const jump = link(scene.title, `#${scene.id}`);
      if (scene.id === id) jump.setAttribute("aria-current", "step");
      details.append(jump);
    }
    sidebar.append(details);
  });
}

function render() {
  const requested = location.hash.slice(1);
  if (scenes.has(requested) && !order.includes(requested)) order = all;
  const id = order.includes(requested) || requested === "index" ? requested : order[0];
  active = id;
  activeImage = 0;
  if (id !== "index") lastScene = id;
  const step = order.indexOf(id);
  root.replaceChildren();
  if (id === "technical") renderTechnical();
  else if (id === "index") renderIndex();
  else renderScreen(scenes.get(id));
  fullMode.setAttribute("aria-pressed", String(order === all && id !== "index"));
  pitchMode.setAttribute("aria-pressed", String(order !== all && id !== "index"));
  indexMode.setAttribute("aria-pressed", String(id === "index"));
  previous.disabled = step === 0;
  next.disabled = step === order.length - 1 || step < 0;
  previous.textContent = step < 0 ? "← Return to walkthrough" : "← Previous";
  position.textContent = step < 0 ? "Appendix" : `${step + 1} of ${order.length}`;
  progress.max = order.length;
  progress.value = step + 1;
  renderSidebar(id);
}

function go(id) {
  const same = location.hash === `#${id}`;
  location.hash = id;
  if (same) render();
  window.scrollTo(0, 0);
}

fullMode.onclick = () => { order = all; go(lastScene); };
pitchMode.onclick = () => { order = data.pitch; go(order[0]); };
indexMode.onclick = () => go("index");
previous.onclick = () => go(active === "index" ? lastScene : order[order.indexOf(active) - 1]);
next.onclick = () => go(order[order.indexOf(active) + 1]);
document.addEventListener("keydown", (event) => {
  if (dialog.open || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || /INPUT|TEXTAREA|BUTTON|SUMMARY/.test(event.target.tagName)) return;
  if (event.key === "ArrowRight" && !next.disabled) next.click();
  if (event.key === "ArrowLeft" && !previous.disabled) previous.click();
});
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
render();
