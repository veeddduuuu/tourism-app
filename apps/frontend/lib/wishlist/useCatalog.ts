import { CURATED_BY_ID } from '../../constants/curatedMedia';
import { useEffect, useState } from 'react';
import { useApiQuery } from '../../hooks/useApiQuery';
import { getPlaces } from '../../services/endpoints/places';
import { getTripHistory } from '../../services/endpoints/trip';
import { getMe } from '../../services/endpoints/auth';
import type { Place } from '../../services/contracts';
import { readDevice, writeDevice } from '../deviceStorage';
import { libraryKey } from './sync';
import type { Entry, Item } from './collection';

type Cache = { ids: string; places: Place[]; fetched: string };

export function useCatalog(entries: Entry[], owner: string | null) {
  const ids = entries.map(e => e.id).join(',');
  const [cache, setCache] = useState<Cache>();
  const [failed, setFailed] = useState(false);
  const key = libraryKey(owner) + '.catalog';
  const result = useApiQuery(async signal => {
    if (!ids) return null;
    const { items } = await getPlaces({ ids, limit: 40 }, signal);
    return { ids, places: items, fetched: new Date().toISOString() };
  }, [ids]);

  useEffect(() => {
    let live = true;
    readDevice(key).then(raw => {
      if (!raw) return;
      const data: Cache = JSON.parse(raw);
      if (live && typeof data.ids === 'string' && Array.isArray(data.places)
        && data.places.every(p => p && typeof p.name === 'string' && Array.isArray(p.images))) {
        setCache(current => current ?? data);
      }
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [key]);

  useEffect(() => {
    if (!result.data || result.data.ids !== ids) return;
    setCache(result.data);
    writeDevice(key, JSON.stringify(result.data)).then(() => setFailed(false), () => setFailed(true));
  }, [result.data, key, ids]);

  const known = new Set(cache?.ids.split(','));
  const items: Item[] = entries.map(entry => {
    const place = cache?.places.find(p => p.id === entry.id);
    const media = CURATED_BY_ID.get(entry.id);
    const missing = !place && known.has(entry.id);
    const fallback = media && !missing ? { id: entry.id, name: media.place, stateName: media.state } : undefined;
    return { entry, place: place ?? fallback, missing };
  });
  return { ...result, items, failed, fetched: cache?.fetched };
}

export function useUpcoming(owner: string | null) {
  return useApiQuery(async signal => {
    if (!owner) return [];
    const me = await getMe(signal);
    if (me.clerkUserId !== owner) return [];
    const trips = await getTripHistory(1, 50, signal);
    return trips.data.flatMap(t => t.userId === me.id && t.generatedItinerary ? [t.generatedItinerary] : []);
  }, [owner]);
}
