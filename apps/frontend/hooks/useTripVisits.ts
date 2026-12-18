import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { readDevice, writeDevice } from '../lib/deviceStorage';
import { useAppAuth } from '../providers/authContext';

type Visits = Record<string, string>;

function parseVisits(raw: string | null): Visits {
  const visits: unknown = raw ? JSON.parse(raw) : {};
  if (!visits || typeof visits !== 'object' || Array.isArray(visits) ||
      Object.values(visits).some((date) => typeof date !== 'string' || !Number.isFinite(Date.parse(date)))) {
    throw new Error('Could not read saved visits.');
  }
  return visits as Visits;
}

export function useTripVisits(tripId: string) {
  const focused=useIsFocused();
  const { userId } = useAppAuth();
  const key = `aaroh.trip-visits.v1.${encodeURIComponent(userId ?? 'guest')}.${encodeURIComponent(tripId)}`;
  const active = useRef('');
  const [progress, setProgress] = useState<{ key: string; visits: Visits }>({ key: '', visits: {} });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    active.current = key;
    let cancelled = false;
    setError('');
    void readDevice(key).then(parseVisits).then((visits) => {
      if (!cancelled) setProgress({ key, visits });
    }).catch(() => {
      if (!cancelled) setError('Could not read your saved visits. Retry to restore your trip progress.');
    });
    return () => { cancelled = true; };
  }, [attempt, key, focused]);
  async function save(stopKey: string, date: string) {
    if (locked.current || progress.key !== key) return false;
    locked.current = true;
    setSaving(true);
    try {
      const visits = parseVisits(await readDevice(key));
      visits[stopKey] ??= date;
      await writeDevice(key, JSON.stringify(visits));
      if (active.current === key) { setProgress({ key, visits }); setError(''); }
      return active.current === key;
    } catch {
      if (active.current === key) setError('Could not save this visit. Your previous progress is still saved.');
      return false;
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }
  return {
    visits: progress.key === key ? progress.visits : {},
    ready: progress.key === key,
    retry: () => setAttempt((value) => value + 1),
    saving, save, error,
  };
}
