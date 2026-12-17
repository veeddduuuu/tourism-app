import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { useSyncExternalStore } from 'react';
export const SUVIDHA_KEY = 'aaroh.suvidha.v1';
type Preferences = { largeText: boolean; reducedMotion: boolean; relaxedPace: boolean };
const defaults: Preferences = { largeText: false, reducedMotion: false, relaxedPace: false };
let state = defaults;
let error = '';
const listeners = new Set<() => void>();
async function read() {
  try {
    const raw = Platform.OS === "web" ? (typeof localStorage === "undefined" ? null : localStorage.getItem(SUVIDHA_KEY)) : await AsyncStorage.getItem(SUVIDHA_KEY);
    const p = raw === null ? defaults : JSON.parse(raw);
    if (!p || Object.keys(defaults).some(k => typeof p[k] !== 'boolean')) throw new Error();
    state = { largeText: p.largeText, reducedMotion: p.reducedMotion, relaxedPace: p.relaxedPace }; error = '';
  } catch { error = 'Preferences could not be read. Existing data is preserved; changes are disabled.'; }
}
const ready = read().then(() => {
  state = { ...state };
  listeners.forEach(fn => fn());
});
if (Platform.OS === "web" && typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === SUVIDHA_KEY || e.key === null) { void read().then(() => { state = { ...state }; listeners.forEach(fn => fn()); }); } });
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function useSuvidha() { return useSyncExternalStore(subscribe, () => state, () => defaults); }
export function suvidhaError() { return error; }
export async function setSuvidha(key: keyof Preferences, value: boolean) {
  await ready;
  if (error) throw new Error(error);
  const next = { ...state, [key]: value };
  if (Platform.OS === 'web') localStorage.setItem(SUVIDHA_KEY, JSON.stringify(next));
  else await AsyncStorage.setItem(SUVIDHA_KEY, JSON.stringify(next));
  state = next; listeners.forEach(fn => fn());
}
