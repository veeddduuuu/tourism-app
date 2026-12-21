import { requestLocationAccess } from "../lib/deviceAccess";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import type { LocationFix } from '../lib/tripCompanion';
import { readTripPermission, watchTripPosition } from '../lib/tripLocation';
import { useAppAuth } from './authContext';

import { readDevice, writeDevice } from '../lib/deviceStorage';

import type { Timing } from '../lib/daySchedule';
type Journey = {
  picks?: { id: string; name: string }[];
  arrivals?: string[];
  discoveries?: string[];
  timings?: Record<string, Timing>;
  dismissed?: string;
  id: string;
  date: string;
  begun: string[];
  ended?: boolean;
};
type Signal = 'waiting' | 'live' | 'paused' | 'denied' | 'unavailable';
type Tracking = {
  restored: boolean;
  journey?: Journey;
  remember: (journey: Journey) => void;
  storageError: boolean;
  tripId: string | null;
  fix: LocationFix | null;
  signal: Signal;
  busy: boolean;
  canAskAgain: boolean;
  start: (tripId: string) => Promise<void>;
  end: () => void;
};
const TrackingContext = createContext<Tracking | null>(null);

export function TripTrackingProvider({ children }: { children: ReactNode }) {
  const { userId } = useAppAuth();
  const key = 'aaroh.companion.v1.' + encodeURIComponent(userId ?? 'guest');
  const [session, setSession] = useState<{ key: string; journey: Journey }>();
  const [storageError, setStorageError] = useState(false);
  const [loaded, setLoaded] = useState('');
  const restored = loaded === key;
  const journey = session?.key === key ? session.journey : undefined;
  const writes = useRef(Promise.resolve());
  const remember = useCallback(
    (journey: Journey) => {
      setSession({ key, journey });
      writes.current = writes.current
        .then(() => writeDevice(key, JSON.stringify(journey)))
        .then(
          () => setStorageError(false),
          () => setStorageError(true),
        );
    },
    [key],
  );
  useEffect(() => {
    let current = true;
    void readDevice(key)
      .then((raw) => {
        if (!current || !raw) return;
        const value = JSON.parse(raw);
        if (typeof value?.id === 'string' && Array.isArray(value.begun))
          setSession((prev) => (prev?.key === key ? prev : { key, journey: value }));
      })
      .catch(() => setStorageError(true))
      .finally(() => {
        if (current) setLoaded(key);
      });
    return () => {
      current = false;
    };
  }, [key]);
  const [tripId, setTripId] = useState<string | null>(null);
  const [fix, setFix] = useState<LocationFix | null>(null);
  const [signal, setSignal] = useState<Signal>('paused');
  const [busy, setBusy] = useState(false);
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [active, setActive] = useState(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const generation = useRef(0);

  const end = useCallback(() => {
    generation.current++;
    pending.current = false;
    setTripId(null);
    setFix(null);
    setSignal('paused');
    setBusy(false);
  }, []);

  useEffect(() => {
    end();
  }, [end, userId]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const start = useCallback(async (id: string) => {
    if (pending.current) return;
    pending.current = true;
    const request = ++generation.current;
    setBusy(true);
    setFix(null);
    try {
      const permission = await requestLocationAccess();
      if (request !== generation.current) return;
      setCanAskAgain(permission.canAskAgain);
      setTripId(id);
      setSignal(permission.granted ? 'waiting' : 'denied');
      setAttempt((value) => value + 1);
    } catch {
      if (request === generation.current) {
        setTripId(id);
        setSignal('unavailable');
      }
    } finally {
      if (request === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!tripId) return;
    if (!active) {
      setFix(null);
      setSignal('paused');
      return;
    }
    let stopped = false;
    let watcher: { remove: () => void } | undefined;
    const noSignal = (denied = false) => {
      if (stopped) return;
      setFix(null);
      setSignal(denied ? 'denied' : 'unavailable');
      if (denied) setCanAskAgain(false);
    };
    const watch = async () => {
      try {
        const permission = await readTripPermission();
        if (stopped) return;
        if (!permission.granted) {
          setCanAskAgain(permission.canAskAgain);
          setSignal('denied');
          return;
        }
        setSignal('waiting');
        watcher = await watchTripPosition((position) => {
          if (stopped) return;
          setFix(position);
          setSignal('live');
        }, noSignal);
        if (stopped) watcher.remove();
      } catch {
        noSignal();
      }
    };
    void watch();
    const timeout = setTimeout(() => {
      if (!stopped) setSignal((state) => (state === 'waiting' ? 'unavailable' : state));
    }, 20_000);
    return () => {
      stopped = true;
      clearTimeout(timeout);
      watcher?.remove();
    };
  }, [active, attempt, tripId]);

  const value = useMemo(
    () => ({ restored, journey, remember, storageError, tripId, fix, signal, busy, canAskAgain, start, end }),
    [restored, journey, remember, storageError, tripId, fix, signal, busy, canAskAgain, start, end],
  );
  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>;
}

export function useTripTracking() {
  const value = useContext(TrackingContext);
  if (!value) throw new Error('Trip tracking requires its provider');
  return value;
}
