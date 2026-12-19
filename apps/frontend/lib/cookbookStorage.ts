import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import {
  COOKBOOK_KEY,
  EMPTY_COOKBOOK,
  decodeCookbook,
  dismissRemovedCookbook,
  encodeCookbook,
  removeFromCookbook,
  restoreToCookbook,
  saveToCookbook,
  type CookbookEntry,
  type CookbookState,
} from './cookbook';
import { readDevice, writeDevice } from './deviceStorage';

interface Snapshot {
  state: CookbookState;
  loaded: boolean;
  busy: boolean;
  error: string | null;
}

let snapshotState: Snapshot = {
  state: EMPTY_COOKBOOK,
  loaded: false,
  busy: false,
  error: null,
};

const listeners = new Set<() => void>();
let pendingQueue: Promise<unknown> = Promise.resolve();
let initialLoad: Promise<void> | null = null;

function emit(patch: Partial<Snapshot>) {
  snapshotState = { ...snapshotState, ...patch };
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function getSnapshot(): Snapshot {
  return snapshotState;
}

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingQueue.then(operation);
  pendingQueue = result.catch(() => {});
  return result;
}

async function readStoredState(): Promise<CookbookState> {
  const raw = await readDevice(COOKBOOK_KEY);
  return decodeCookbook(raw);
}

async function loadCookbookInternal(): Promise<void> {
  if (snapshotState.loaded && !snapshotState.error) return;
  if (initialLoad) return initialLoad;
  initialLoad = serialize(async () => {
    try {
      const next = await readStoredState();
      emit({ state: next, loaded: true, error: null });
    } catch (err) {
      emit({
        loaded: true,
        error:
          err instanceof Error
            ? err.message
            : 'Your personal cookbook could not be read on this device. Existing data has been preserved.',
      });
    } finally {
      initialLoad = null;
    }
  });
  return initialLoad;
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === COOKBOOK_KEY || event.key === null) {
      void reloadCookbook();
    }
  });
}

export async function reloadCookbook(): Promise<void> {
  initialLoad = null;
  emit({ loaded: false, error: null });
  await loadCookbookInternal();
}

async function mutateCookbook(transform: (current: CookbookState) => CookbookState): Promise<CookbookState> {
  return serialize(async () => {
    emit({ busy: true });
    try {
      const current = await readStoredState();
      const next = transform(current);
      await writeDevice(COOKBOOK_KEY, encodeCookbook(next));
      emit({ state: next, loaded: true, busy: false, error: null });
      return next;
    } catch (err) {
      emit({ busy: false });
      throw err instanceof Error ? err : new Error('Your device could not update your cookbook.');
    }
  });
}

export function saveDishToCookbook(entry: Omit<CookbookEntry, 'savedAt' | 'removedAt'>) {
  return mutateCookbook((current) => saveToCookbook(current, entry));
}

export function removeDishFromCookbook(id: string) {
  return mutateCookbook((current) => removeFromCookbook(current, id));
}

export function restoreDishToCookbook(id: string) {
  return mutateCookbook((current) => restoreToCookbook(current, id));
}

export function dismissRemovedDish(id: string) {
  return mutateCookbook((current) => dismissRemovedCookbook(current, id));
}

export function useCookbook(): Snapshot {
  const value = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    void loadCookbookInternal();
  }, []);
  return value;
}
