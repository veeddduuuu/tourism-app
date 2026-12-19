import { useEffect, useRef, useState } from 'react';
import { readDevice, writeDevice } from '../deviceStorage';
import { toggleWishlist, useWishlist } from '../../stores/wishlistStore';
import { deviceEntries, empty, importEntries, type Entry, type Library } from './collection';
import { libraryKey, parseLibrary, sync } from './sync';

async function load(owner: string | null) {
  const raw = await readDevice(libraryKey(owner));
  return raw === null ? empty : parseLibrary(JSON.parse(raw), owner);
}

// The parent keys this subtree by session and selected library. No account
// entries or late network results ever enter the shared device wishlist.
export function useCollection(owner: string | null) {
  const device = useWishlist();
  const [library, setLibrary] = useState<Library>();
  const [error, setError] = useState('');
  const [undo, setUndo] = useState<Entry>();
  const [conflict, setConflict] = useState<Library>();
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const active = useRef<AbortController | null>(null);
  const key = libraryKey(owner);
  const [openedAt] = useState(() => new Date().toISOString());
  const entries = owner ? library?.entries ?? [] : deviceEntries(device.ids, library?.entries, openedAt);

  useEffect(() => {
    let live = true;
    setError('');
    load(owner).then(data => { if (live) setLibrary(data); })
      .catch(() => { if (live) setError('Cannot read this collection. Check device storage and retry.'); });
    return () => { live = false; active.current?.abort(); };
  }, [owner, retry]);

  async function run(operation: (signal: AbortSignal) => Promise<void>) {
    if (!library || active.current || device.busy) return false;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    try {
      await operation(controller.signal);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please retry.');
      return false;
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  async function persist(next: Library) {
    try {
      await writeDevice(key, JSON.stringify(next));
      setLibrary(next);
    } catch {
      throw new Error('Could not save on this device. Check available storage and retry.');
    }
  }
  function edit(next: Entry[]) {
    return persist({ revision: library!.revision, pending: !!owner, entries: next });
  }
  async function exchange(local: Library, signal: AbortSignal) {
    if (!owner) return;
    const result = await sync(owner, local, signal).catch(() => {
      throw new Error('Account sync is unavailable. Your local copy is unchanged. Retry sync when connected.');
    });
    if (signal.aborted) return;
    if (result.conflict) setConflict(result.conflict);
    else {
      await persist(result.saved);
      setConflict(undefined);
      setUndo(undefined);
    }
  }

  return {
    entries, library, error, undo, conflict, busy: busy || device.busy,
    retry: () => setRetry(r => r + 1),
    save: (entry: Entry) => run(() => edit(entries.map(e => e.id === entry.id
      ? { ...entry, updatedAt: new Date().toISOString() } : e))),
    remove: (entry: Entry) => run(async () => {
      const remaining = entries.filter(e => e.id !== entry.id);
      if (!owner) {
        await toggleWishlist(entry.id);
        // Retain undo even if separate metadata storage is full.
        setUndo(entry);
      }
      await edit(remaining);
      if (owner) setUndo(entry);
    }),
    restore: () => run(async () => {
      if (!undo) return;
      const present = entries.some(e => e.id === undo.id);
      if (!owner && !present) await toggleWishlist(undo.id);
      await edit([...entries.filter(e => e.id !== undo.id), undo]);
      setUndo(undefined);
    }),
    refresh: () => run(signal => exchange(library!, signal)),
    importDevice: () => run(async signal => {
      if (!owner || !device.loaded || device.error) return;
      const deviceData = await load(null);
      const merged = importEntries(entries, deviceEntries(device.ids, deviceData.entries));
      if (merged.length === entries.length) {
        await exchange(library!, signal);
        return;
      }
      const next = { ...library!, entries: merged, pending: true };
      await persist(next);
      await exchange(next, signal);
    }),
    keepRemote: () => run(async () => {
      await persist(conflict!);
      setConflict(undefined);
      setUndo(undefined);
    }),
    keepLocal: () => run(signal => exchange({ ...library!, revision: conflict!.revision }, signal)),
  };
}
