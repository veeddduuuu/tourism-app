import { useCallback, useEffect, useRef, useState } from "react";
import { indiaTime } from "./feed";
import { INITIAL_PREFS, readExplore, writeExplore, type Preferences } from "./preferences";

export function useExplorePreferences(owner: string | null) {
  const [prefs, setPrefs] = useState(INITIAL_PREFS);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const current = useRef(prefs);
  const pending = useRef(Promise.resolve());
  const writable = useRef(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    pending.current.then(() => readExplore(owner)).then(value => {
      if (!active) return;
      current.current = value;
      setPrefs(value);
      writable.current = true;
      setError("");
    }).catch(() => {
      if (active) setError("Explore preferences could not be read. Existing settings were kept.");
    }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [owner, attempt]);

  const persist = useCallback((next: Preferences) => {
    pending.current = pending.current.then(() => writeExplore(owner, next)).then(() => setError("")).catch(() => {
      setError("Your Explore preferences changed for this session. They could not be saved on this device.");
    });
  }, [owner]);

  const update = useCallback((change: (value: Preferences) => Preferences) => {
    const next = change(current.current);
    if (next === current.current) return;
    current.current = next;
    setPrefs(next);
    if (writable.current) persist(next);
  }, [persist]);

  const syncClock = useCallback(() => {
    const { day, hour } = indiaTime(new Date());
    update(value => value.day?.date === day ? value : { ...value, day: { date: day, hour, revision: 0, interactions: value.feedback.interactions } });
  }, [update]);

  useEffect(() => {
    if (!ready) return;
    syncClock();
    const timer = setInterval(syncClock, 15_000);
    return () => clearInterval(timer);
  }, [ready, syncClock]);

  return { prefs, ready, error, update, syncClock, retry: () => {
    if (writable.current) persist(current.current);
    else setAttempt(value => value + 1);
  } };
}
