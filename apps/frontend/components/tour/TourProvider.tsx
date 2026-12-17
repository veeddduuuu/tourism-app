import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect, usePathname } from "expo-router";
import { useAppAuth } from "../../providers/authContext";
import { readDevice, writeDevice } from "../../lib/deviceStorage";
import { createStore, steps, tourKey, type Task } from "../../lib/tour";

const Context = createContext<ReturnType<typeof createStore> | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const { userId } = useAppAuth();
  const store = useMemo(() => createStore(tourKey(userId), readDevice, writeDevice), [userId]);
  useEffect(() => { void store.load(); }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useTour() {
  const store = useContext(Context)!;
  const state = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const step = state.active ? steps.find(s => s.id === state.progress.paused) : undefined;
  return { ...state, store, step };
}

// Only mounted, focused destination content earns credit. The tab itself never does.
export function useTourVisit(id: Task, available = true) {
  const { store, ready } = useTour();
  useFocusEffect(useCallback(() => {
    if (ready && available) store.arrive(id);
  }, [ready, available, id, store]));
}

export function TourBackHandler() {
  const { store, active } = useTour();
  const path = usePathname();
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      store.stop(true);
      return true;
    });
    return () => sub.remove();
  }, [active, store, path]);
  return null;
}
