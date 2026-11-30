import { useRef, useState } from 'react';
import { useApiQuery } from './useApiQuery';
import { getOrCreatePackingList, updatePackingList, type PackingMutation } from '../services/endpoints/trips';
import { useAppAuth } from '../providers/authContext';

export function usePackingList(tripId: string | null) {
  const { isLoaded, isSignedIn, userId } = useAppAuth();
  const query = useApiQuery(signal => isLoaded && isSignedIn && tripId ? getOrCreatePackingList(tripId, signal).then(list => ({ owner: userId, list })) : Promise.resolve(null), [tripId, isLoaded, isSignedIn, userId]);
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const busy = useRef(false);
  const identity = useRef(userId);
  identity.current = userId;
  const mutate = async (change: PackingMutation) => {
    if (!tripId || busy.current) return;
    const owner = userId;
    busy.current = true; setSaving(true); setMutationError(null);
    try {
      await updatePackingList(tripId, change);
      if (identity.current === owner) query.refetch();
    } catch (err) {
      if (identity.current === owner) setMutationError(err instanceof Error ? err.message : 'Could not save checklist. Try again.');
    } finally { busy.current = false; setSaving(false); }
  };
  return { list: isSignedIn && query.data?.owner === userId ? query.data.list : null, loading: query.loading || !isLoaded, error: query.error?.message ?? mutationError, fetchList: () => { setMutationError(null); query.refetch(); }, mutate, saving, isSignedIn };
}
