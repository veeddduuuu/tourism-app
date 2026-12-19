/**
 * Pure domain logic and storage codec for the personal cookbook (D06).
 * Independent of React Native so state transitions, validation, limits,
 * remove/restore and reload persistence can be unit-tested directly.
 */

export const COOKBOOK_KEY = 'aaroh.cookbook.v1';
export const COOKBOOK_LIMIT = 60;
export const COOKBOOK_REMOVED_LIMIT = 20;

export type CookbookRecordKind = 'recipe' | 'dish' | 'unknown';

export interface CookbookEntry {
  id: string;
  name: string;
  stateName: string | null;
  category: string | null;
  prepTime: number | null;
  difficulty: string | null;
  imageUrl: string | null;
  recordKind: CookbookRecordKind;
  savedAt: string;
  removedAt?: string;
}

export interface CookbookState {
  version: 1;
  saved: CookbookEntry[];
  removed: CookbookEntry[];
}

export const EMPTY_COOKBOOK: CookbookState = {
  version: 1,
  saved: [],
  removed: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidIso(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function isValidEntry(value: unknown, requireRemovedAt: boolean): value is CookbookEntry {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || !value.id.trim() || value.id.length > 100) return false;
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > 160) return false;
  if (value.stateName !== null && typeof value.stateName !== 'string') return false;
  if (value.category !== null && typeof value.category !== 'string') return false;
  if (
    value.prepTime !== null &&
    (typeof value.prepTime !== 'number' || !Number.isFinite(value.prepTime) || value.prepTime < 0)
  ) {
    return false;
  }
  if (value.difficulty !== null && typeof value.difficulty !== 'string') return false;
  if (value.imageUrl !== null && typeof value.imageUrl !== 'string') return false;
  if (value.recordKind !== 'recipe' && value.recordKind !== 'dish' && value.recordKind !== 'unknown') {
    return false;
  }
  if (!isValidIso(value.savedAt)) return false;
  if (requireRemovedAt) {
    if (!isValidIso(value.removedAt)) return false;
  } else if (value.removedAt !== undefined && !isValidIso(value.removedAt)) {
    return false;
  }
  return true;
}

export function decodeCookbook(raw: string | null): CookbookState {
  if (!raw) return EMPTY_COOKBOOK;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  if (!isRecord(parsed) || parsed.version !== 1) {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  if (!Array.isArray(parsed.saved) || !Array.isArray(parsed.removed)) {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  if (parsed.saved.length > COOKBOOK_LIMIT || parsed.removed.length > COOKBOOK_REMOVED_LIMIT) {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  if (
    !parsed.saved.every((entry) => isValidEntry(entry, false)) ||
    !parsed.removed.every((entry) => isValidEntry(entry, true))
  ) {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  const savedIds = new Set(parsed.saved.map((entry) => entry.id));
  const removedIds = new Set(parsed.removed.map((entry) => entry.id));
  if (savedIds.size !== parsed.saved.length || removedIds.size !== parsed.removed.length) {
    throw new Error('Your personal cookbook could not be read on this device. Existing data has been preserved.');
  }
  return {
    version: 1,
    saved: parsed.saved,
    removed: parsed.removed,
  };
}

export function encodeCookbook(state: CookbookState): string {
  return JSON.stringify(state);
}

/** Save or refresh a dish in the personal cookbook, clearing any matching removed entry. */
export function saveToCookbook(
  state: CookbookState,
  entry: Omit<CookbookEntry, 'savedAt' | 'removedAt'>,
  nowIso: string = new Date().toISOString(),
): CookbookState {
  const existing = state.saved.find((item) => item.id === entry.id);
  if (!existing && state.saved.length >= COOKBOOK_LIMIT) {
    throw new Error(`Your cookbook holds up to ${COOKBOOK_LIMIT} dishes. Remove one before saving another.`);
  }
  const nextEntry: CookbookEntry = {
    ...entry,
    recordKind:
      entry.recordKind === 'unknown' && existing && existing.recordKind !== 'unknown'
        ? existing.recordKind
        : entry.recordKind,
    savedAt: existing?.savedAt ?? nowIso,
  };
  const saved = existing
    ? state.saved.map((item) => (item.id === entry.id ? nextEntry : item))
    : [nextEntry, ...state.saved];
  const removed = state.removed.filter((item) => item.id !== entry.id);
  return { version: 1, saved, removed };
}

/** Move a saved dish into the recently-removed shelf so it can be restored. */
export function removeFromCookbook(
  state: CookbookState,
  id: string,
  nowIso: string = new Date().toISOString(),
): CookbookState {
  const target = state.saved.find((item) => item.id === id);
  if (!target) return state;
  const saved = state.saved.filter((item) => item.id !== id);
  const removedEntry: CookbookEntry = { ...target, removedAt: nowIso };
  const removed = [removedEntry, ...state.removed.filter((item) => item.id !== id)].slice(
    0,
    COOKBOOK_REMOVED_LIMIT,
  );
  return { version: 1, saved, removed };
}

/** Restore a previously removed dish back into the saved cookbook. */
export function restoreToCookbook(
  state: CookbookState,
  id: string,
  nowIso: string = new Date().toISOString(),
): CookbookState {
  const target = state.removed.find((item) => item.id === id);
  if (!target) return state;
  if (!state.saved.some((item) => item.id === id) && state.saved.length >= COOKBOOK_LIMIT) {
    throw new Error(`Your cookbook holds up to ${COOKBOOK_LIMIT} dishes. Remove one before restoring another.`);
  }
  const { removedAt: _removedAt, ...rest } = target;
  const restored: CookbookEntry = { ...rest, savedAt: nowIso };
  const saved = [restored, ...state.saved.filter((item) => item.id !== id)];
  const removed = state.removed.filter((item) => item.id !== id);
  return { version: 1, saved, removed };
}

/** Permanently dismiss an item from the recently-removed restore list. */
export function dismissRemovedCookbook(state: CookbookState, id: string): CookbookState {
  if (!state.removed.some((item) => item.id === id)) return state;
  return {
    version: 1,
    saved: state.saved,
    removed: state.removed.filter((item) => item.id !== id),
  };
}
