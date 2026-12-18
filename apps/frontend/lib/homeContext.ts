import { useCallback, useEffect, useState } from "react";
import { getPref, setPref } from "./prefs";
import { parseRecentSearches } from "./homeAction";

const HOME_CITY_KEY = "home_city_v1";
const RECENT_SEARCHES_KEY = "recent_searches_v1";

export interface HomeCityChoice {
  name: string;
  stateName?: string | null;
}

function parseCity(raw: string | null): HomeCityChoice | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "name" in parsed &&
      typeof (parsed as { name: unknown }).name === "string" &&
      (parsed as { name: string }).name.trim().length > 0
    ) {
      const stateVal = (parsed as { stateName?: unknown }).stateName;
      return {
        name: (parsed as { name: string }).name.trim(),
        stateName: typeof stateVal === "string" ? stateVal.trim() : null,
      };
    }
  } catch {
    // Ignore malformed local preference.
  }
  return null;
}

export function useHomeCity() {
  const [city, setCityState] = useState<HomeCityChoice | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void getPref(HOME_CITY_KEY).then((raw) => {
      if (!active) return;
      setCityState(parseCity(raw));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const setCity = useCallback((next: HomeCityChoice | null) => {
    setCityState(next);
    void setPref(HOME_CITY_KEY, next ? JSON.stringify(next) : null);
  }, []);

  return { city, loaded, setCity };
}

export function useRecentSearches(refreshKey?: string | boolean) {
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void getPref(RECENT_SEARCHES_KEY).then((raw) => {
      if (!active) return;
      setItems(parseRecentSearches(raw));
    });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const clear = useCallback(() => {
    setItems([]);
    void setPref(RECENT_SEARCHES_KEY, null);
  }, []);

  return { items, clear };
}
