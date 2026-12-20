import { and, eq, ilike, inArray, or } from 'drizzle-orm';
import { db } from '../db';
import { cacheGet, cacheSet } from '../db/redis';
import {
  cities,
  festivals,
  historyEntries,
  places,
  states,
  traditionalFoods,
} from '../db/schema';
import { generateGroundedStory, generateStory, type StoryContent } from './placeNarration';
import {
  hasStoryMaterial,
  storyContextFromRows,
  storyEvidenceCount,
  storyFallbackNotice,
  type StorySource,
} from './storyGrounding';
import { outfitsForLocation, type ClothingOutfit } from './tryOn';

const STORY_TTL = 604800;

export interface PlaceHubQuery {
  city: string;
  place?: string;
  destination?: string;
  date?: string;
}

export interface PlaceHubPayload {
  city: string;
  place: string | null;
  destination: string | null;
  date: string | null;
  resolved: {
    cityId: string | null;
    cityName: string | null;
    stateId: string | null;
    stateName: string | null;
    placeId: string | null;
    placeName: string | null;
  };
  story:
    | (StoryContent & {
        cached: boolean;
        audioUrl: null;
        grounded?: boolean;
        notice?: string | null;
        sources?: StorySource[];
      })
    | null;
  foods: Array<{
    id: string;
    name: string;
    category: string | null;
    description: string | null;
    imageUrl: string | null;
    stateName: string | null;
  }>;
  relatedPlaces: Array<{
    id: string;
    name: string;
    category: string | null;
    rating: string | null;
    historyBrief: string | null;
    images: unknown;
    cityName: string | null;
    stateName: string | null;
  }>;
  history: Array<{
    id: string;
    era: string | null;
    year: number | null;
    eventTitle: string;
    description: string | null;
    placeName: string | null;
  }>;
  festivals: Array<{
    id: string;
    name: string;
    month: number | null;
    description: string | null;
    traditions: string | null;
    isNational: boolean | null;
    stateName: string | null;
  }>;
  outfits: ClothingOutfit[];
}

function monthFromDate(date?: string): number | null {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (m) return Number(m[2]);
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getMonth() + 1;
}

function factsBlock(hub: PlaceHubPayload): string {
  const lines: string[] = [];
  const focused = hub.relatedPlaces.find(
    (p) => p.id === hub.resolved.placeId
  );
  if (focused?.historyBrief) {
    lines.push(`Focus place: ${focused.name} — ${focused.historyBrief}`);
  }
  if (hub.foods.length) {
    lines.push(
      `Foods: ${hub.foods.map((f) => `${f.name}${f.description ? ` (${f.description})` : ''}`).join('; ')}`
    );
  }
  if (hub.relatedPlaces.length) {
    lines.push(
      `Nearby / related: ${hub.relatedPlaces.map((p) => p.name).join(', ')}`
    );
  }
  if (hub.history.length) {
    lines.push(
      `History: ${hub.history
        .map((h) => `${h.year ?? h.era ?? ''} ${h.eventTitle}`.trim())
        .join('; ')}`
    );
  }
  if (hub.festivals.length) {
    lines.push(`Festivals around this visit: ${hub.festivals.map((f) => f.name).join(', ')}`);
  }
  if (hub.outfits.length) {
    lines.push(`Traditional clothes: ${hub.outfits.map((o) => o.name).join(', ')}`);
  }
  return lines.join('\n');
}

export function buildPlaceFacts(hub: PlaceHubPayload): string {
  return factsBlock(hub);
}

export async function loadPlaceHub(
  q: PlaceHubQuery,
  opts: { includeStory?: boolean } = {}
): Promise<PlaceHubPayload> {
  const includeStory = opts.includeStory !== false;
  const cityName = q.city.trim();
  const placeName = q.place?.trim() || null;
  const destination = q.destination?.trim() || null;
  const month = monthFromDate(q.date);

  const cityRows = cityName
    ? await db
        .select({
          id: cities.id,
          name: cities.name,
          stateId: cities.stateId,
          stateName: states.name,
        })
        .from(cities)
        .leftJoin(states, eq(cities.stateId, states.id))
        .where(ilike(cities.name, cityName))
        .limit(1)
    : [];

  let city = cityRows[0] ?? null;

  const stateRows = destination
    ? await db
        .select({ id: states.id, name: states.name })
        .from(states)
        .where(ilike(states.name, destination))
        .limit(1)
    : [];

  let state = stateRows[0] ?? null;

  if (!state && city?.stateId && city.stateName) {
    state = { id: city.stateId, name: city.stateName };
  }

  if (!city && destination && destination.toLowerCase() !== cityName.toLowerCase()) {
    const destCity = await db
      .select({
        id: cities.id,
        name: cities.name,
        stateId: cities.stateId,
        stateName: states.name,
      })
      .from(cities)
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(ilike(cities.name, destination))
      .limit(1);
    if (destCity[0] && !city) city = destCity[0];
  }

  const placeConditions = [];
  if (city?.id) placeConditions.push(eq(places.cityId, city.id));
  else if (state?.id) placeConditions.push(eq(states.id, state.id));

  let relatedPlaces: Array<{
    id: string;
    name: string;
    category: string | null;
    rating: string | null;
    historyBrief: string | null;
    images: unknown;
    cityName: string | null;
    stateName: string | null;
    cityId: string | null;
  }> = [];

  if (placeConditions.length) {
    relatedPlaces = await db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        rating: places.rating,
        historyBrief: places.historyBrief,
        images: places.images,
        cityName: cities.name,
        stateName: states.name,
        cityId: places.cityId,
      })
      .from(places)
      .leftJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(and(...placeConditions))
      .limit(12);
  }

  let matchedPlace = placeName
    ? relatedPlaces.find(
        (p) => p.name.toLowerCase() === placeName.toLowerCase()
      )
    : null;

  if (placeName && !matchedPlace) {
    const searched = await db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        rating: places.rating,
        historyBrief: places.historyBrief,
        images: places.images,
        cityName: cities.name,
        stateName: states.name,
        cityId: places.cityId,
      })
      .from(places)
      .leftJoin(cities, eq(places.cityId, cities.id))
      .leftJoin(states, eq(cities.stateId, states.id))
      .where(ilike(places.name, `%${placeName}%`))
      .limit(1);
    if (searched[0]) {
      matchedPlace = searched[0];
      if (!relatedPlaces.some((p) => p.id === searched[0].id)) {
        relatedPlaces = [searched[0], ...relatedPlaces].slice(0, 12);
      }
    }
  }

  const stateIdForFood = city?.stateId ?? state?.id ?? null;
  const foods = stateIdForFood
    ? await db
        .select({
          id: traditionalFoods.id,
          name: traditionalFoods.name,
          category: traditionalFoods.category,
          description: traditionalFoods.description,
          imageUrl: traditionalFoods.imageUrl,
          stateName: states.name,
        })
        .from(traditionalFoods)
        .leftJoin(states, eq(traditionalFoods.stateId, states.id))
        .where(eq(traditionalFoods.stateId, stateIdForFood))
        .limit(10)
    : [];

  const placeIds = relatedPlaces.map((p) => p.id);
  const history = placeIds.length
    ? await db
        .select({
          id: historyEntries.id,
          era: historyEntries.era,
          year: historyEntries.year,
          eventTitle: historyEntries.eventTitle,
          description: historyEntries.description,
          placeName: places.name,
        })
        .from(historyEntries)
        .leftJoin(places, eq(historyEntries.placeId, places.id))
        .where(inArray(historyEntries.placeId, placeIds))
        .limit(12)
    : [];

  const festivalConds = [];
  if (month) festivalConds.push(eq(festivals.month, month));
  const festivalWhere =
    stateIdForFood && festivalConds.length
      ? and(
          ...festivalConds,
          or(eq(festivals.stateId, stateIdForFood), eq(festivals.isNational, true))
        )
      : festivalConds.length
        ? and(...festivalConds)
        : stateIdForFood
          ? or(eq(festivals.stateId, stateIdForFood), eq(festivals.isNational, true))
          : undefined;

  const festivalRows = await db
    .select({
      id: festivals.id,
      name: festivals.name,
      month: festivals.month,
      description: festivals.description,
      traditions: festivals.traditions,
      isNational: festivals.isNational,
      stateName: states.name,
    })
    .from(festivals)
    .leftJoin(states, eq(festivals.stateId, states.id))
    .where(festivalWhere)
    .limit(8);

  let story: PlaceHubPayload['story'] = null;
  if (includeStory) {
    const storyLabel = (placeName || cityName || destination || 'India').trim().toLowerCase();
    // Ground the narration in the places/history rows loaded above (Spec 02).
    const context = storyContextFromRows(relatedPlaces, history);
    const grounded = hasStoryMaterial(context);
    const storyKey = grounded
      ? `story:hub:v2:${storyLabel}:${context.version}`
      : `story:hub:v2:ungrounded:${storyLabel}:${storyEvidenceCount(context)}`;
    type CachedStory = Omit<NonNullable<PlaceHubPayload['story']>, 'cached'>;
    const cachedStory = await cacheGet<CachedStory>(storyKey);
    if (cachedStory) {
      story = { ...cachedStory, cached: true };
    } else {
      try {
        const target = {
          state: destination ?? undefined,
          city: cityName,
          place: placeName ?? undefined,
        };
        const payload: CachedStory = grounded
          ? {
              ...(await generateGroundedStory(target, context)),
              grounded: true,
              notice: null,
              audioUrl: null,
            }
          : {
              ...(await generateStory(destination || cityName, {
                city: cityName,
                place: placeName ?? undefined,
              })),
              sources: [],
              grounded: false,
              notice: storyFallbackNotice(storyEvidenceCount(context)),
              audioUrl: null,
            };
        await cacheSet(storyKey, payload, STORY_TTL);
        story = { ...payload, cached: false };
      } catch (err) {
        console.error('[placeHub] story failed:', err);
        story = null;
      }
    }
  }

  const outfits = outfitsForLocation(cityName, destination ?? undefined);

  return {
    city: cityName,
    place: placeName,
    destination,
    date: q.date ?? null,
    resolved: {
      cityId: city?.id ?? null,
      cityName: city?.name ?? cityName,
      stateId: city?.stateId ?? state?.id ?? null,
      stateName: city?.stateName ?? state?.name ?? destination,
      placeId: matchedPlace?.id ?? null,
      placeName: matchedPlace?.name ?? placeName,
    },
    story,
    foods,
    relatedPlaces: relatedPlaces.map(({ cityId: _c, ...rest }) => rest),
    history,
    festivals: festivalRows,
    outfits,
  };
}

export async function loadPlaceFactsOnly(q: PlaceHubQuery) {
  const hub = await loadPlaceHub(q, { includeStory: false });
  const sources = [
    ...hub.relatedPlaces.map(({id}) => ({type: 'place', id})),
    ...hub.foods.map(({id}) => ({type: 'food', id})),
    ...hub.history.map(({id}) => ({type: 'history', id})),
    ...hub.festivals.map(({id}) => ({type: 'festival', id})),
  ];
  return { facts: buildPlaceFacts(hub), sources };
}
