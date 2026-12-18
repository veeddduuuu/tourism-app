import { ApiError, apiGet, apiPost } from '../../services/http';
import { validDate, type Library, type Entry } from './collection';

export function libraryKey(owner: string | null) {
  return 'aaroh.collections.v1.' + (owner ? 'account.' + encodeURIComponent(owner) : 'device');
}

export function parseLibrary(data: Library, owner: string | null): Library {
  if (!data || !Number.isSafeInteger(data.revision) || data.revision < 0 ||
      typeof data.pending !== 'boolean' || !Array.isArray(data.entries) ||
      data.entries.length > 40 || new Set(data.entries.map(e => e.id)).size !== data.entries.length ||
      data.entries.some(e => !e || typeof e.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(e.id)
        || e.source !== (owner ? 'import' : 'device') || !Number.isFinite(Date.parse(e.updatedAt))
        || typeof e.visited !== 'boolean' || typeof e.dismissed !== 'boolean'
        || [e.note, e.trip, e.theme, e.date].some(v => typeof v !== 'string')
        || e.note.length > 500 || e.trip.length > 80 || e.theme.length > 80 || (e.date && !validDate(e.date)))) {
    throw new Error('Saved places could not be read. Nothing was replaced.');
  }
  return data;
}

type Remote = { owner: string; revision: number; entries: Entry[] };
function checked(owner: string, response: Remote): Library {
  if (response.owner !== owner) throw new Error('Account changed. Reopen saved places.');
  return parseLibrary({ revision: response.revision, entries: response.entries, pending: false }, owner);
}

export async function sync(owner: string, local: Library, signal?: AbortSignal) {
  if (local.pending) {
    try {
      const { revision, entries } = local;
      return { saved: checked(owner, await apiPost<Remote>('/wishlist', { owner, revision, entries }, { signal })) };
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 409)) throw error;
    }
  }
  const remote = checked(owner, await apiGet<Remote>('/wishlist', undefined, { signal }));
  // A lost acknowledgement can cause a retry to hit a newer revision.
  // JSONB may reorder object keys, so compare by field.
  if (local.pending && (remote.entries.length !== local.entries.length || local.entries.some((e, i) =>
    (Object.keys(e) as (keyof Entry)[]).some(key => e[key] !== remote.entries[i][key])))) {
    return { conflict: remote };
  }
  return { saved: remote };
}
