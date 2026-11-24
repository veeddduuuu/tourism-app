import { useSyncExternalStore } from 'react';
export const SUVIDHA_KEY = 'aaroh.suvidha.v1';
type Preferences = { largeText: boolean; reducedMotion: boolean; relaxedPace: boolean };
const defaults: Preferences = { largeText: false, reducedMotion: false, relaxedPace: false };
let state = defaults;
let error = '';
const listeners = new Set<() => void>();
function read() {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(SUVIDHA_KEY);
    const p = raw === null ? defaults : JSON.parse(raw);
    if (!p || Object.keys(defaults).some(k => typeof p[k] !== 'boolean')) throw new Error();
    state = { largeText: p.largeText, reducedMotion: p.reducedMotion, relaxedPace: p.relaxedPace }; error = '';
  } catch { error = 'Preferences could not be read. Existing data is preserved; changes are disabled.'; }
}
read();
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === SUVIDHA_KEY || e.key === null) { read(); listeners.forEach(fn => fn()); } });
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function useSuvidha() { return useSyncExternalStore(subscribe, () => state, () => defaults); }
export function suvidhaError() { return error; }
export function setSuvidha(key: keyof Preferences, value: boolean) {
  read();
  if (error) throw new Error(error);
  const next = { ...state, [key]: value };
  if (typeof localStorage !== 'undefined') localStorage.setItem(SUVIDHA_KEY, JSON.stringify(next));
  state = next; listeners.forEach(fn => fn());
}
