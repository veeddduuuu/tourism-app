// React hook to manage loading the packing list from the backend
import { useCallback, useState } from 'react';
import { getOrCreatePackingList } from '../services/endpoints/trips';
import type { PackingList } from '@aaroh/shared';

type State = 'idle' | 'loading' | 'success' | 'error';

export function usePackingList(tripId: string | null) {
  const [state, setState] = useState<State>('idle');
  const [list, setList] = useState<PackingList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    if (!tripId) return;
    setState('loading');
    setError(null);
    try {
      const data = await getOrCreatePackingList(tripId);
      setList(data);
      setState('success');
    } catch (e: any) {
      setError(e.message || 'Failed to load packing list');
      setState('error');
    }
  }, [tripId]);

  return { list, state, error, fetchList, isLoading: state === 'loading' };
}