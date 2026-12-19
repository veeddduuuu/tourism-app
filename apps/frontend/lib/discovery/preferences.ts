import { useEffect, useSyncExternalStore } from "react";
import { readDevice, writeDevice } from "../deviceStorage";
import { rememberSearch, validQuery } from "./catalog";

const key = "aaroh.discovery.v1";

export type DiscoveryCity = { id: string; name: string; stateName: string | null };
type Preferences = { city: DiscoveryCity | null; recent: string[] };
type Snapshot = Preferences & { storageError: boolean };

let snapshot: Snapshot = { city: null, recent: [], storageError: false };
const listeners = new Set<() => void>();
let loading: Promise<void> | undefined;
let writes = Promise.resolve();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(patch: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach(listener => listener());
}

function load() {
  loading ??= readDevice(key).then(raw => {
    if (raw) {
      const stored = JSON.parse(raw) as Partial<Preferences> | null;
      const city = stored?.city;
      publish({
        city: city && typeof city.id === "string" && typeof city.name === "string" &&
          (city.stateName === null || typeof city.stateName === "string") ? city : null,
        recent: Array.isArray(stored?.recent)
          ? stored.recent.filter(value => typeof value === "string" && validQuery(value)).slice(0, 8) : [],
      });
    }
  }).catch(() => publish({ storageError: true }));
  return loading;
}

async function update(change: (current: Preferences) => Partial<Preferences>) {
  await load();
  publish(change(snapshot));
  const { city, recent } = snapshot;
  writes = writes.then(async () => {
    try {
      await writeDevice(key, JSON.stringify({ city, recent }));
      publish({ storageError: false });
    } catch {
      publish({ storageError: true });
    }
  });
  await writes;
}

export function useDiscoveryPreferences() {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
  useEffect(() => { void load(); }, []);
  return current;
}

export const chooseDiscoveryCity = (city: DiscoveryCity | null) => update(() => ({
  city: city ? { id: city.id, name: city.name, stateName: city.stateName } : null,
}));
export const addRecentSearch = (query: string) => update(({ recent }) => ({ recent: rememberSearch(recent, query) }));
export const clearRecentSearches = () => update(() => ({ recent: [] }));
