import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { getFoods } from "../../services/endpoints/foods";
import { getPlaces, getPlacesNear } from "../../services/endpoints/places";
import { getVideos } from "../../services/endpoints/videos";
import { apiGet } from "../../services/http";
import type { Place } from "../../services/contracts";
import type { CatalogState } from "../../services/endpoints/catalog";
import { cardsForPlace, editorialCards, foodCard, placeTopics, videoCard } from "./candidates";
import type { Coordinates, DateRange, Topic, ViewName } from "./feed";

type FeedInput = {
  city?: string;
  state?: string;
  region?: string;
  states: readonly CatalogState[];
  origin?: Coordinates;
  radiusKm: number;
  view: ViewName;
  dates?: DateRange;
  day: string;
  savedIds: readonly string[];
  savedOnly: boolean;
};
type Forecast = { days: { date: string; rainChance: number | null }[] };

const CACHE_LIFETIME = 5 * 60_000;
const CACHE_LIMIT = 24;

function cacheQuery<Query, Result>(fetch: (query: Query, signal: AbortSignal) => Promise<Result>) {
  const cache = new Map<string, { loadedAt: number; result: Result }>();
  return {
    async get(query: Query, signal: AbortSignal) {
      const key = JSON.stringify(query);
      const entry = cache.get(key);
      if (entry && Date.now() - entry.loadedAt < CACHE_LIFETIME) return entry.result;
      const result = await fetch(query, signal);
      if (!signal.aborted) {
        cache.delete(key);
        cache.set(key, { loadedAt: Date.now(), result });
        if (cache.size > CACHE_LIMIT) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
      }
      return result;
    },
    clear: () => cache.clear(),
  };
}

export function createFeedSources() {
  const places = cacheQuery(getPlaces);
  const foods = cacheQuery(getFoods);
  const videos = cacheQuery(getVideos);
  const near = cacheQuery(({ lat, lng, radiusKm }: Coordinates & { radiusKm: number }, signal) =>
    getPlacesNear(lat, lng, { radiusKm, limit: 30 }, signal));
  const weather = cacheQuery((origin: Coordinates, signal) =>
    apiGet<Forecast>("/weather", origin, { signal, timeoutMs: 4000 }));
  return {
    places, foods, videos, near, weather,
    clear() {
      for (const source of [places, foods, videos, near, weather]) source.clear();
    },
  };
}

export async function loadFeed(input: FeedInput, signal: AbortSignal, sources: ReturnType<typeof createFeedSources>) {
  const { city, state, origin, radiusKm, view, dates, day, states, savedIds, savedOnly } = input;
  const nearby = view === "Nearby" || view === "Weekend";
  const national = view === "India";
  const regionStates = states.filter(item => item.region === input.region);
  const selectedStates = national && (state || input.region)
    ? state ? [state] : regionStates.map(item => item.name)
    : [];
  const noScope = national && !!input.region && selectedStates.length === 0;
  const local = !national && !nearby && city ? { city } : undefined;
  const ids = [...new Set([...savedIds, ...(!nearby && !savedOnly ? CURATED_MEDIA.map(item => item.id) : [])])];
  const page = (query: Parameters<typeof getPlaces>[0], limit = 30) =>
    sources.places.get({ ...query, limit }, signal).then(result => result.items);
  const jobs = {
    known: ids.length ? page({ ids: ids.join(",") }, 50) : Promise.resolve([]),
    places: savedOnly || nearby || noScope ? Promise.resolve([]) :
      local ? page(local, 50) : selectedStates.length ?
        Promise.all(selectedStates.map(name => page({ state: name }, 24))).then(results => results.flat()) :
        page({}, 50),
    near: !savedOnly && origin && nearby ? sources.near.get({ ...origin, radiusKm }, signal)
      .then(places => places.length ? page({ ids: places.map(place => place.id).join(",") }, 30) : []) : Promise.resolve([]),
    food: nearby || savedOnly || noScope ? Promise.resolve([]) :
      Promise.all((selectedStates.length ? selectedStates : [state]).map(name =>
        sources.foods.get({ state: name, limit: selectedStates.length > 1 ? 5 : 18 }, signal).then(result => result.items)))
        .then(results => results.flat()),
    videos: nearby || savedOnly || noScope ? Promise.resolve([]) :
      sources.videos.get({ state: !input.region ? state : undefined, limit: 20 }, signal).then(result => result.items),
    weather: origin && !national && !savedOnly && view !== "Nearby" ?
      sources.weather.get(origin, signal) : Promise.resolve(null),
  };
  const [known, places, near, food, videos, weather] = await Promise.allSettled([
    jobs.known, jobs.places, jobs.near, jobs.food, jobs.videos, jobs.weather,
  ]);
  const items = new Map<string, Place>();
  for (const result of [known, places, near]) {
    if (result.status === "fulfilled") result.value.forEach(item => items.set(item.id, item));
  }
  const sourcePlaces = [...items.values()];
  const cards = sourcePlaces.flatMap(place => cardsForPlace(place, {
    saved: savedIds.includes(place.id), outing: view === "Weekend" || view === "For you",
    local: !savedOnly && !nearby && !!city && place.cityName === city,
  }));
  if (!nearby && !savedOnly) {
    if (known.status === "rejected" && !input.region && !state) {
      for (const item of CURATED_MEDIA) {
        cards.push({ kind: "daily", sourceId: item.id, placeId: item.id, title: item.place,
          scope: { kind: "state", state: item.state }, source: { label: "the Aaroh catalog" }, topics: ["Culture"],
          media: { image: item.image, alt: item.place, bundled: true, credit: item.author + " · " + item.license, creditUrl: item.sourceUrl },
          action: { label: "Explore " + item.place, href: { pathname: "/destination/[id]", params: { id: item.id } } } });
      }
    }
    cards.push(...editorialCards());
    if (food.status === "fulfilled") cards.push(...food.value.map(foodCard));
    if (videos.status === "fulfilled") cards.push(...videos.value.flatMap(item => videoCard(item) ?? []));
  }
  const forecast = weather.status === "fulfilled" ? weather.value?.days.find(item => item.date === (dates?.start ?? day)) : undefined;
  return { cards,
    saveTopics: [...new Set<Topic>(sourcePlaces.filter(place => savedIds.includes(place.id)).flatMap(placeTopics))],
    rain: typeof forecast?.rainChance === "number" ? forecast.rainChance >= 60 : undefined,
    failed: [known, places, near, food].some(result => result.status === "rejected"),
  };
}
