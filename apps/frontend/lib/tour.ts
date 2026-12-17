import { tourTargets } from "../constants/navigation";

export const steps = [
  { id: "search", tab: "index", area: "Home", title: "Search India", route: "/search", hint: "Tap Search to find a place." },
  { id: "plan", tab: "my-trips", area: "Trips", title: "Plan a trip", route: "/state-selector", hint: "Open the planner to choose your destination." },
  { id: "translate", tab: "tools", area: "Tools", title: "Translate", route: "/translate", hint: "Open Translate to try a phrase." },
  { id: "passport", tab: "profile", area: "You", title: "Cultural Passport", route: "/passport", hint: "Open your Passport to see your visits." },
] as const;

export type Task = keyof typeof tourTargets;
export type Progress = { version: 1; completed: Task[]; hidden: boolean; paused: Task | null };
export const tourKey = (user: string | null) => "aaroh.tour.v1." + (user ? "user." + encodeURIComponent(user) : "guest");

export function restore(raw: string | null): Progress {
  const data = raw ? JSON.parse(raw) : null;
  const valid = data?.version === 1;
  return {
    version: 1,
    completed: steps.filter(s => valid && Array.isArray(data.completed) && data.completed.includes(s.id)).map(s => s.id),
    hidden: valid && data.hidden === true,
    paused: valid ? steps.find(s => s.id === data.paused)?.id ?? null : null,
  };
}

export function visit(progress: Progress, id: Task): Progress {
  return progress.completed.includes(id) ? progress :
    { ...progress, completed: [...progress.completed, id] };
}

export function following(id: Task, completed: Task[]) {
  return steps.slice(steps.findIndex(s => s.id === id) + 1).find(s => !completed.includes(s.id))?.id ?? null;
}

type State = { progress: Progress; ready: boolean; active: boolean; replay: boolean; error: boolean; mounted: Task | null };
let writes = Promise.resolve();

export function createStore(key: string, readDevice: (key: string) => Promise<string | null>,
  writeDevice: (key: string, value: string) => Promise<void>) {
  let state: State = { progress: restore(null), ready: false, active: false, replay: false, error: false, mounted: null };
  const listeners = new Set<() => void>();
  const publish = (change: Partial<State>) => {
    state = { ...state, ...change };
    listeners.forEach(fn => fn());
  };
  const save = (progress: Progress, change: Partial<State> = {}) => {
    publish({ ...change, progress });
    writes = writes.then(() => writeDevice(key, JSON.stringify(progress)))
      .then(() => publish({ error: false }), () => publish({ error: true }));
  };
  function advance(progress: Progress) {
    const paused = state.progress.paused && following(state.progress.paused, state.replay ? [] : progress.completed);
    save({ ...progress, paused }, { active: !!paused, mounted: null });
  }
  return {
    snapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    async load() {
      await writes;
      try {
        const progress = restore(await readDevice(key));
        if (!state.ready) publish({ progress, ready: true });
      } catch { publish({ ready: true, error: true }); }
    },
    start(id: Task, replay = false) {
      save({ ...state.progress, paused: id, hidden: false }, { active: true, replay, mounted: null });
    },
    stop(pause = false) {
      save({ ...state.progress, paused: pause ? state.progress.paused : null }, { active: false, mounted: null });
    },
    hide(hidden: boolean) { save({ ...state.progress, hidden }); },
    skip() { advance(state.progress); },
    mount(mounted: Task | null) { publish({ mounted }); },
    arrive(id: Task) {
      const next = visit(state.progress, id);
      if (state.active && state.progress.paused === id) advance(next);
      else if (next !== state.progress) {
        save(next.paused === id ? { ...next, paused: following(id, next.completed) } : next);
      }
    },
  };
}
