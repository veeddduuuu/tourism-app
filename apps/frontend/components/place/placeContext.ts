import type { CatalogCity, Place } from "../../services/contracts";
import { getCities, getPlace, getPlaces } from "../../services/endpoints/places";
import { getCatalogStates } from "../../services/endpoints/catalog";
import { ApiError } from "../../services/http";
import { decodePacks, OFFLINE_STORAGE_KEY, type OfflineEntry, type OfflinePack } from "../../lib/offlinePacks";

export type PlaceParams = Partial<Record<"id" | "placeId" | "place" | "city" | "destination" | "date" | "tab", string | string[]>>;
export type PlaceContext = { id?: string; place?: string; city?: string; destination?: string; date?: string };
export type PlaceTab = "overview" | "stories" | "nearby" | "tips" | "food" | "chat" | "wear";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isCatalogPlaceId = (value?: string): value is string => !!value && uuid.test(value);
const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
export const normalizePlaceName = (value?: string | null) =>
  (value ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export function readPlaceContext(params: PlaceParams): PlaceContext {
  const place = first(params.place);
  const id = first(params.id) ?? first(params.placeId);
  return {
    id: id?.toLowerCase() ?? (isCatalogPlaceId(place) ? place.toLowerCase() : undefined),
    place: place && !uuid.test(place) ? place : undefined,
    city: first(params.city),
    destination: first(params.destination),
    date: first(params.date),
  };
}

export function readPlaceTab(value?: string | string[]): PlaceTab {
  switch (first(value)) {
    case "explore":
    case "nearby": return "nearby";
    case "story":
    case "stories": return "stories";
    case "tips": return "tips";
    case "food": return "food";
    case "chat": return "chat";
    case "wear": return "wear";
    default: return "overview";
  }
}

export function hubLink(place: Pick<Place, "id" | "name" | "cityName" | "stateName">, date?: string, tab?: PlaceTab) {
  return {
    pathname: "/place-hub" as const,
    params: { id: place.id, place: place.name, city: place.cityName ?? "", destination: place.stateName ?? "", date: date ?? "", tab: tab ?? "overview" },
  };
}

export function placeLocality(place: Pick<Place, "cityName" | "stateName">) {
  return [place.cityName, place.stateName].filter(Boolean).join(", ");
}

type PlaceArea = { kind: "area"; city?: CatalogCity; state?: string; stateId?: string; title: string };
type Choice = { kind: "choose"; places: Place[] };
type CityChoice = { kind: "chooseCity"; cities: CatalogCity[] };
type OfflinePlace = { kind: "offline"; entry: OfflineEntry; pack: OfflinePack };
export type PlaceResolution = PlaceArea | Choice | CityChoice | OfflinePlace | { kind: "place"; place: Place } | { kind: "missing" };

type LocationHints = { city?: string; state?: string; destination?: string };
function locationHints(context: PlaceContext): LocationHints {
  const [city, state] = (context.city ?? context.destination ?? "").split(",").map(value => value.trim());
  return { city: city || undefined, state: state || undefined, destination: context.destination };
}

export function matchPlaceName(places: Place[], context: PlaceContext): PlaceResolution {
  const { city, state, destination } = locationHints(context);
  const same = (a?: string | null, b?: string | null) => normalizePlaceName(a) === normalizePlaceName(b);
  const exact = places.filter(place => same(place.name, context.place));
  const inLocality = exact.filter(place =>
    (!city || same(city, place.cityName) || same(city, place.stateName)) && (!state || same(state, place.stateName)));
  const inDestination = inLocality.filter(place => destination && same(destination, place.stateName));
  const matches = inDestination.length ? inDestination : inLocality;
  if (matches.length === 1) return { kind: "place", place: matches[0] };
  const choices = matches.length ? matches : exact.length ? exact : places.slice(0, 5);
  return choices.length ? { kind: "choose", places: choices } : { kind: "missing" };
}

async function findNamedPlace(context: PlaceContext, signal: AbortSignal) {
  const places = new Map<string, Place>();
  const limit = 50;
  let page = 1;
  while (!signal.aborted) {
    const result = await getPlaces({ search: context.place, limit, page }, signal);
    for (const place of result.items) places.set(place.id, place);
    if (page * result.limit >= result.total || !result.items.length) break;
    page++;
  }
  return matchPlaceName([...places.values()], context);
}

async function resolveArea(context: PlaceContext, signal: AbortSignal): Promise<PlaceResolution> {
  const { city: name, state, destination } = locationHints(context);
  if (!name || normalizePlaceName(name) === "india") return { kind: "area", title: "India" };
  const same = (a?: string | null, b?: string | null) => normalizePlaceName(a) === normalizePlaceName(b);
  const cities = (await getCities(undefined, signal)).filter(city => same(city.name, name));
  const inState = cities.filter(city => same(city.stateName, state ?? destination));
  const matches = inState.length || state ? inState : cities;
  if (matches.length > 1) return { kind: "chooseCity", cities: matches };
  if (matches.length === 1) {
    const [city] = matches;
    return { kind: "area", city, state: city.stateName ?? undefined, title: city.name };
  }
  const states = await getCatalogStates(signal);
  const region = states.find(region => same(region.name, name));
  return region ? { kind: "area", state: region.name, stateId: region.id, title: region.name } : { kind: "missing" };
}

// The existing chat API accepts names. Verify the name can round-trip before sending a place question.
export async function confirmChatLocation(place: Place | null, city: string | undefined, signal: AbortSignal) {
  if (city) {
    const cities = await getCities(undefined, signal);
    if (cities.filter(item => normalizePlaceName(item.name) === normalizePlaceName(city)).length !== 1) return false;
  }
  if (!place) return true;
  const result = await findNamedPlace({ place: place.name, city: city || place.stateName || undefined }, signal);
  return result.kind === "place" && result.place.id === place.id;
}

function offlinePlace(id: string): OfflinePlace | undefined {
  try {
    if (typeof localStorage === "undefined") return;
    for (const pack of decodePacks(localStorage.getItem(OFFLINE_STORAGE_KEY))) {
      const entry = pack.places.find(place => place.id === id);
      if (entry) return { kind: "offline", entry, pack };
    }
  } catch {
    // A damaged or inaccessible pack should leave the regular retry available.
  }
}

export async function resolvePlace(context: PlaceContext, signal: AbortSignal, allowArea: boolean): Promise<PlaceResolution> {
  if (!context.id && !context.place) return allowArea ? resolveArea(context, signal) : { kind: "missing" };
  if (context.id && !isCatalogPlaceId(context.id)) return { kind: "missing" };
  try {
    if (context.id) return { kind: "place", place: await getPlace(context.id, signal) };
    const result = await findNamedPlace(context, signal);
    // The list response omits detail attribution. Fetch the selected catalog record by ID.
    if (result.kind === "place") {
      return resolvePlace({ ...context, id: result.place.id }, signal, allowArea);
    }
    return result;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404 || error.status === 400) return { kind: "missing" };
      if (context.id && !error.isAbort && (error.status === 0 || error.status >= 500)) {
        const saved = offlinePlace(context.id);
        if (saved) return saved;
      }
    }
    throw error;
  }
}
