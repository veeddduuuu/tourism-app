export interface DayStop {
  name: string;
  place_id: string | null;
  from_catalog: boolean;
  lat: number | null;
  lng: number | null;
  category: string | null;
  locked?: boolean;
}

interface RouteDay {
  places?: string[];
  stops?: DayStop[];
  morning: string;
  afternoon: string;
  evening: string;
}

export function dayStops(day: RouteDay): DayStop[] {
  const stops = [...(day.stops ?? [])];
  for (const raw of day.places ?? []) {
    const name = raw.trim();
    if (name && !stops.some((stop) => stop.name.toLowerCase() === name.toLowerCase())) {
      stops.push({ name, place_id: null, from_catalog: false, category: null, lat: null, lng: null });
    }
  }
  return stops;
}

export function stopKey(stop: DayStop) {
  return stop.place_id ? "id:" + stop.place_id : "name:" + stop.name;
}

export function routeVersion(stops: DayStop[]) {
  return JSON.stringify(stops.map((stop) => [stopKey(stop), !!stop.locked]));
}

export function reviseDay<T extends RouteDay>(day: T, stops: DayStop[]) {
  const before = dayStops(day);
  if (!stops.length || stops.length > Math.max(8, before.length))
    throw new Error("Keep at least one stop and add up to eight.");
  if (new Set(stops.map(stopKey)).size !== stops.length)
    throw new Error("This stop is already on the route.");
  before.forEach((stop, i) => {
    if (stop.locked && (!stops[i] || stopKey(stops[i]) !== stopKey(stop)))
      throw new Error("Unlock " + stop.name + " before changing its position.");
  });
  const routeChanged =
    before.length !== stops.length || before.some((stop, i) => stopKey(stop) !== stopKey(stops[i]));
  const places = stops.map((stop) => stop.name);
  // Slot prose can refer to removed stops or an earlier order.
  if (!routeChanged) return { ...day, stops, places };
  const slots = [[], [], []] as string[][];
  places.forEach((name, i) => slots[Math.floor((i * 3) / places.length)].push(name));
  const [morning, afternoon, evening] = slots.map(names => names.join(", "));
  return { ...day, stops, places, morning, afternoon, evening };
}
