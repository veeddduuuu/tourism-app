import assert from "node:assert/strict";
import test from "node:test";
import { createStore, restore, tourKey } from "./tour";

function device() {
  const data = new Map<string, string>();
  return async (user: string | null) => {
    const store = createStore(tourKey(user), async key => data.get(key) ?? null,
      async (key, value) => { data.set(key, value); });
    await store.load();
    return store;
  };
}

test("sign-out restores guest progress without sharing account visits or dismissal", async () => {
  const login = device();
  (await login(null)).arrive("translate");
  const first = await login("guest");
  first.arrive("plan");
  first.hide(true);
  assert.deepEqual((await login("another")).snapshot().progress, restore(null));
  assert.deepEqual((await login(null)).snapshot().progress, { ...restore(null), completed: ["translate"] });
  assert.equal((await login("guest")).snapshot().progress.hidden, true);
});

test("missing targets, skips, restart and replay never award visits", async () => {
  const login = device();
  const store = await login(null);
  store.arrive("passport");
  store.arrive("passport");
  store.start("search");
  store.mount(null);
  assert.equal(store.snapshot().progress.paused, "search");
  store.skip();
  store.stop(true);
  const resumed = await login(null);
  assert.equal(resumed.snapshot().active, false);
  assert.equal(resumed.snapshot().progress.paused, "plan");
  resumed.start("plan");
  resumed.arrive("plan");
  resumed.arrive("translate");
  assert.equal(resumed.snapshot().active, false);
  resumed.start("search", true);
  resumed.skip();
  assert.equal(resumed.snapshot().progress.paused, "plan");
  assert.deepEqual(resumed.snapshot().progress.completed, ["passport", "plan", "translate"]);
});

test("restore accepts only known version and distinct destination IDs", () => {
  assert.deepEqual(restore('{"version":2,"hidden":true}'), restore(null));
  assert.deepEqual(restore('{"version":1,"completed":["other","plan","plan"],"paused":"unknown"}'),
    { ...restore(null), completed: ["plan"] });
});
