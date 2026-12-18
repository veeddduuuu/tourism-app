import { useSyncExternalStore } from "react";

import type { TripPlan } from "../services/contracts";
import { AAROHI_GUIDE_PROFILE } from "../constants/guides";

export type Gender = "male" | "female";
export type AgeGroup = "young" | "adult" | "senior";

export interface Guide {
  id: string;
  name: string;
  role: string;
  totem: string; // role emoji, e.g. "🍛"
  color: string;
  gender: Gender;
  ageGroup: AgeGroup;
  avatar: string; // person emoji derived from gender + ageGroup
  greeting: string;
  tips: string[];
}

/** Prefs aligned with Aaroh POST /ai/trip/plan request. */
export interface TripPrefs {
  pilgrimage?: "amritsar";
  constraints?: import("../services/contracts").TripConstraints;
  destination: string;
  origin: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  budget: number;
  currency: string;
  travelers: number;
  pace: "relaxed" | "moderate" | "packed";
  interests: string[];
  stayType: "hostel" | "budget" | "boutique" | "luxury" | "apartment" | null;
  transportMode: "any" | "flight" | "train" | "car" | "mixed";
}

export type PlannerAttempt = { values: string; id: string };

export interface AppState {
  language: string;
  guide: Guide | null;
  destinationState: string | null;
  tripPrefs: TripPrefs | null;
  plannerDraft: TripPrefs | null;
  plannerAttempt: PlannerAttempt | null;
  savedPlan: TripPlan | null;
  /** Plan currently on screen (after chat edits); read by rain-plan / trip-chat. */
  activePlan: TripPlan | null;
  setLanguage: (lang: string) => void;
  setGuide: (guide: Guide) => void;
  setDestinationState: (state: string | null) => void;
  setTripPrefs: (prefs: TripPrefs | null) => void;
  setPlannerDraft: (draft: TripPrefs | null) => void;
  setPlannerAttempt: (attempt: PlannerAttempt | null) => void;
  setSavedPlan: (plan: TripPlan | null) => void;
  setActivePlan: (plan: TripPlan | null) => void;
}

// Minimal dependency-free global store (zustand isn't installed in this app).
let state = {
  language: "en" as string,
  guide: AAROHI_GUIDE_PROFILE as Guide | null,
  destinationState: null as string | null,
  tripPrefs: null as TripPrefs | null,
  plannerDraft: null as TripPrefs | null,
  plannerAttempt: null as PlannerAttempt | null,
  savedPlan: null as TripPlan | null,
  activePlan: null as TripPlan | null,
};

// Browser-local plans survive reloads. Account persistence is handled by the API.
try {
  if (typeof localStorage !== 'undefined') {
    const saved = JSON.parse(localStorage.getItem('aaroh.active-trip.v1') || 'null');
    if (saved?.itinerary?.days?.length && saved?.budget && saved?.trip_id) state = { ...state, activePlan: saved, savedPlan: saved };
  }
} catch { /* Keep the current session usable when storage is unavailable. */ }
const listeners = new Set<() => void>();

function setState(partial: Partial<typeof state>) {
  state = { ...state, ...partial };
  if ('activePlan' in partial) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(state.activePlan)); } catch { /* UI exposes browser persistence scope. */ }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Actions are defined once so their references stay stable across renders.
const actions = {
  setLanguage: (language: string) => setState({ language }),
  setGuide: (guide: Guide) => setState({ guide }),
  setDestinationState: (destinationState: string | null) =>
    setState({ destinationState }),
  setTripPrefs: (tripPrefs: TripPrefs | null) => setState({ tripPrefs }),
  setPlannerDraft: (plannerDraft: TripPrefs | null) => setState({ plannerDraft }),
  setPlannerAttempt: (plannerAttempt: PlannerAttempt | null) => setState({ plannerAttempt }),
  setSavedPlan: (savedPlan: TripPlan | null) => setState({ savedPlan }),
  setActivePlan: (activePlan: TripPlan | null) => setState({ activePlan }),
};

function getSnapshot(): AppState {
  return { ...state, ...actions };
}

/**
 * useAppStore(selector) — subscribe to a slice of the global app state. Mirrors
 * the zustand API the rest of the app expects. The selected value must be a
 * stable reference/primitive (state fields and actions are), which it is.
 */
export function useAppStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => selector(getSnapshot())
  );
}

// Non-hook access for imperative reads/writes if ever needed.
export const appStore = {
  getState: getSnapshot,
  setLanguage: actions.setLanguage,
  setGuide: actions.setGuide,
  setDestinationState: actions.setDestinationState,
  setTripPrefs: actions.setTripPrefs,
  setPlannerDraft: actions.setPlannerDraft,
  setSavedPlan: actions.setSavedPlan,
  setActivePlan: actions.setActivePlan,
};
