import { readDevice, writeDevice } from "../deviceStorage";
import type { CatalogCity } from "../../services/contracts";
import { coordinates, TOPICS, VIEWS, validRange, type DateRange, type Feedback, type Topic, type ViewName } from "./feed";

export type SelectedCity = Pick<CatalogCity, "id" | "name" | "stateName" | "lat" | "lng">;
export type Filters = {
  view: ViewName;
  date: "Any date" | "Today" | "Date range";
  range?: DateRange;
  savedOnly: boolean;
  category?: Topic;
  state?: string;
  region?: string;
  map: boolean;
  radiusKm: number;
};
export const DEFAULT_FILTERS: Filters = { view: "For you", date: "Any date", savedOnly: false, map: false, radiusKm: 50 };
export const EMPTY_FEEDBACK: Feedback = { hidden: [], visited: [], interactions: {} };
export const RADII = [10, 25, 50, 100] as const;
export type Preferences = {
  city?: SelectedCity;
  recent: SelectedCity[];
  filters: Filters;
  feedback: Feedback;
  interests: Topic[];
  day?: { date: string; hour: number; revision: number; interactions: Feedback["interactions"] };
  memories: boolean;
};
export const INITIAL_PREFS: Preferences = {
  recent: [], filters: DEFAULT_FILTERS, feedback: EMPTY_FEEDBACK, interests: [], memories: false,
};
function strings(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter(x => typeof x === "string" && x.length <= 150))].slice(-500) : [];
}

function selected(value: unknown): SelectedCity | undefined {
  const city = value as Partial<SelectedCity> | undefined;
  if (!city || typeof city.id !== "string" || typeof city.name !== "string" || !city.name.trim()) return undefined;
  const point = coordinates(typeof city.lat === "string" ? city.lat : null, typeof city.lng === "string" ? city.lng : null);
  return { id: city.id, name: city.name, stateName: typeof city.stateName === "string" ? city.stateName : null,
    lat: point ? String(point.lat) : null, lng: point ? String(point.lng) : null };
}
function readInteractions(values: Feedback["interactions"] | undefined): Feedback["interactions"] {
  return Object.fromEntries(TOPICS.flatMap(topic => {
    const count = values?.[topic];
    return typeof count === "number" && Number.isFinite(count) ? [[topic, Math.min(5, Math.max(0, count))]] : [];
  }));
}

export function parsePreferences(raw: string | null): Preferences {
  if (raw === null) return INITIAL_PREFS;
  const value = JSON.parse(raw) as Partial<Preferences> | null;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Explore preferences");
  const { city, recent, filters, feedback, interests, day } = value;
  const interactions = readInteractions(feedback?.interactions);
  const range = filters?.range;
  const validDate = range && validRange(range);
  return {
    city: selected(city),
    recent: Array.isArray(recent) ? recent.flatMap(item => selected(item) ?? []).slice(0, 5) : [],
    filters: {
      view: filters && VIEWS.includes(filters.view) ? filters.view : DEFAULT_FILTERS.view,
      date: filters?.date === "Today" ? "Today" : filters?.date === "Date range" && validDate ? "Date range" : "Any date",
      range: validDate ? range : undefined,
      savedOnly: filters?.savedOnly === true, map: filters?.map === true,
      category: filters?.category && TOPICS.includes(filters.category) ? filters.category : undefined,
      state: typeof filters?.state === "string" ? filters.state : undefined,
      region: typeof filters?.region === "string" ? filters.region : undefined,
      radiusKm: RADII.find(radius => radius === filters?.radiusKm) ?? DEFAULT_FILTERS.radiusKm,
    },
    feedback: { hidden: strings(feedback?.hidden), visited: strings(feedback?.visited), interactions },
    interests: Array.isArray(interests) ? TOPICS.filter(topic => interests.includes(topic)) : [],
    day: day && typeof day.date === "string" && day.hour >= 0 && day.hour < 24 &&
      Number.isSafeInteger(day.revision) && day.revision >= 0 ? { ...day, interactions: readInteractions(day.interactions ?? interactions) } : undefined,
    memories: value.memories === true,
  };
}

const storageKey = (owner: string | null) => "aaroh.explore.v1." + (owner ? "account." + owner : "device");
export async function readExplore(owner: string | null) {
  return parsePreferences(await readDevice(storageKey(owner)));
}
export function writeExplore(owner: string | null, prefs: Preferences) {
  return writeDevice(storageKey(owner), JSON.stringify(prefs));
}

export function rememberCity(prefs: Preferences, city?: SelectedCity): Preferences {
  return { ...prefs, city, recent: city ? [city, ...prefs.recent.filter(item => item.id !== city.id)].slice(0, 5) : prefs.recent,
    filters: { ...prefs.filters, state: undefined, region: undefined } };
}
