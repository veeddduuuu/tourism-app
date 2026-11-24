import type { NearbyPlace } from './catalog';
import type { DailyForecast } from '../tripPlanner/tools/weatherOpenMeteo';
import type { ItineraryStop } from '../tripPlanner/types';
import { envNumber } from '../utils/envNumber';

/**
 * Pure rules for the weather reroute brain (Spec 03). See
 * docs/AI_SPECS_01-04_IMPLEMENTATION.md for why these thresholds/categories.
 * Thresholds and radii can be tuned per deployment via the env vars below.
 */

/** Open-Meteo `precipitation_probability_max` at or above this = rainy day. */
export const RAIN_PROBABILITY_THRESHOLD = envNumber('WEATHER_REROUTE_RAIN_PCT', 50, { min: 1, max: 100 });
/** Daytime highs at or above this make long outdoor stretches a bad idea. */
export const HEAT_THRESHOLD_C = envNumber('WEATHER_REROUTE_HEAT_C', 40, { min: 25, max: 55 });
/** First search radius around the day's city, widened once if too few hits. */
export const REROUTE_RADIUS_KM = envNumber('WEATHER_REROUTE_RADIUS_KM', 15, { min: 1, max: 100 });
export const REROUTE_WIDE_RADIUS_KM = Math.max(
  REROUTE_RADIUS_KM,
  envNumber('WEATHER_REROUTE_WIDE_RADIUS_KM', 30, { min: 1, max: 200 })
);
export const ALTERNATIVE_COUNT = 3;

// WMO codes: rain/drizzle-heavy, showers, thunderstorms, snow.
const WET_CODES = new Set([55, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);

/** Indoor / covered / flexible place categories and how strongly to prefer them. */
export const INDOOR_CATEGORY_WEIGHT: Record<string, number> = {
  museum: 1,
  temple: 0.85,
  fort: 0.6, // palace halls and fort interiors are covered; ramparts are not
  heritage: 0.5, // palaces, tombs, stepwells — mixed
  other: 0.3,
};
export const INDOOR_CATEGORIES = Object.keys(INDOOR_CATEGORY_WEIGHT);
export const OUTDOOR_CATEGORIES = new Set(['nature', 'beach', 'hill']);

const OUTDOOR_WORDS =
  /\b(trek(?:king)?|hik(?:e|ing)|beach(?:es)?|lakes?|lakeside|boat(?:ing)?|gardens?|parks?|sunset|sunrise|safari|waterfalls?|camp(?:ing)?|walk(?:ing)?|stroll|ghats?|viewpoints?|cruise|rafting|paragliding|picnic|zoo|desert|dunes|camel|island|snorkel(?:l?ing)?|kayak(?:ing)?|ropeway|cable car|promenade|riverfront|bazaars?|markets?|street food|ramparts)\b/gi;

export interface WeatherSignal {
  source: 'open-meteo' | 'assumed' | 'unavailable';
  provider?: string;
  fetched_at?: string;
  date: string;
  condition: string;
  precipitation_chance: number | null;
  high_c: number | null;
  weather_code: number | null;
  stressed: boolean;
  reasons: string[];
}

export function weatherSignal(
  date: string,
  forecast: DailyForecast | null,
  opts: { assumeBad?: boolean; unavailableNote?: string } = {}
): WeatherSignal {
  if (opts.assumeBad) {
    return {
      source: 'assumed',
      date,
      condition: forecast?.condition ?? 'rain (assumed)',
      precipitation_chance: forecast?.precipitation_chance ?? null,
      high_c: forecast?.high_c ?? null,
      weather_code: forecast?.weather_code ?? null,
      stressed: true,
      reasons: ['bad weather assumed by request (demo/testing override, not a live forecast)'],
    };
  }
  if (!forecast) {
    return {
      source: 'unavailable',
      date,
      condition: 'unknown',
      precipitation_chance: null,
      high_c: null,
      weather_code: null,
      stressed: false,
      reasons: [opts.unavailableNote ?? 'no live forecast for this date'],
    };
  }

  const reasons: string[] = [];
  if (forecast.precipitation_chance >= RAIN_PROBABILITY_THRESHOLD) {
    reasons.push(`${Math.round(forecast.precipitation_chance)}% chance of rain`);
  }
  if (WET_CODES.has(forecast.weather_code)) reasons.push(`forecast: ${forecast.condition}`);
  if (SNOW_CODES.has(forecast.weather_code)) reasons.push(`forecast: ${forecast.condition}`);
  if (forecast.high_c >= HEAT_THRESHOLD_C) {
    reasons.push(`extreme heat (high ${Math.round(forecast.high_c)}°C)`);
  }
  return {
    source: 'open-meteo',
    date,
    condition: forecast.condition,
    precipitation_chance: forecast.precipitation_chance,
    high_c: forecast.high_c,
    weather_code: forecast.weather_code,
    stressed: reasons.length > 0,
    reasons: [...new Set(reasons)],
  };
}

/** Short phrase used to make every reason cite the weather. */
export function weatherPhrase(signal: WeatherSignal): string {
  if (signal.source === 'assumed') return 'If it rains';
  const first = signal.reasons[0];
  return first ? `${first[0].toUpperCase()}${first.slice(1)}` : 'Bad weather';
}

export interface RerouteDay {
  date: string;
  city?: string;
  theme?: string;
  morning?: string;
  afternoon?: string;
  evening?: string;
  places?: string[];
  stops?: ItineraryStop[];
}

export interface OutdoorActivity {
  slot: 'morning' | 'afternoon' | 'evening' | 'stop';
  text: string;
  signals: string[];
}

export function detectOutdoorActivities(day: RerouteDay): OutdoorActivity[] {
  const out: OutdoorActivity[] = [];
  for (const slot of ['morning', 'afternoon', 'evening'] as const) {
    const text = (day[slot] ?? '').trim();
    if (!text) continue;
    const words = [...new Set((text.match(OUTDOOR_WORDS) ?? []).map((w) => w.toLowerCase()))];
    if (words.length) out.push({ slot, text: text.slice(0, 160), signals: words });
  }
  for (const stop of day.stops ?? []) {
    if (stop.category && OUTDOOR_CATEGORIES.has(stop.category)) {
      out.push({ slot: 'stop', text: stop.name, signals: [`category:${stop.category}`] });
    }
  }
  return out;
}

export interface RankedCandidate extends NearbyPlace {
  score: number;
}

/**
 * Open-air sites that land in covered categories (ghats and garden memorials
 * are filed as heritage): never offered as shelter from the weather.
 */
const OPEN_AIR_NAME = /\b(ghats?|lakes?|sarovar|sagar|gardens?|bagh|park|beach|falls|waterfalls?)\b/i;

export function rankIndoorCandidates(
  candidates: NearbyPlace[],
  radiusKm: number
): RankedCandidate[] {
  return candidates
    .filter((c) => c.category === 'museum' && !OPEN_AIR_NAME.test(c.name))
    .map((c) => {
      const weight = INDOOR_CATEGORY_WEIGHT[c.category ?? 'other'] ?? 0.3;
      const proximity =
        c.distanceKm == null ? 0.5 : Math.max(0, 1 - c.distanceKm / radiusKm);
      const rating = (c.rating ?? 3) / 5;
      return { ...c, score: Math.round((weight * 0.6 + proximity * 0.25 + rating * 0.15) * 1000) / 1000 };
    })
    .sort((a, b) => b.score - a.score)
    .map((c, i) => ({ ...c, ref: `C${i + 1}` }));
}

export interface ReroutePick {
  ref: string;
  reason: string;
  replaces: string;
}

export interface RerouteAlternative {
  rank: number;
  kind: 'place' | 'food' | 'fallback';
  from_catalog: boolean;
  place_id: string | null;
  food_id: string | null;
  name: string;
  category: string | null;
  lat: number | null;
  lng: number | null;
  distance_km: number | null;
  reason: string;
  replaces: string;
}

const CATEGORY_WHY: Record<string, string> = {
  museum: 'museum galleries are likely indoors; confirm access and hours',
  temple: 'temple halls and courtyards are mostly covered',
  fort: 'palace halls and fort interiors are covered',
  heritage: 'its interiors give shelter between showers',
  other: 'it works as a covered stop',
};

export function templateReason(signal: WeatherSignal, category: string | null): string {
  const why = CATEGORY_WHY[category ?? 'other'] ?? CATEGORY_WHY.other;
  return `${weatherPhrase(signal)} — ${why}.`;
}

/** Make sure a model-written reason cites both the weather and the place type. */
export function normalizeReason(
  reason: string,
  signal: WeatherSignal,
  category: string | null
): string {
  let text = reason.trim();
  if (!text) return templateReason(signal, category);
  if (!/(rain|storm|shower|drizzle|heat|hot|snow|wet|weather|precip|monsoon|°c|%)/i.test(text)) {
    text = `${weatherPhrase(signal)}: ${text}`;
  }
  if (category && !text.toLowerCase().includes(category)) {
    text = `${text} (${category})`;
  }
  return text;
}

/**
 * Turn model picks + ranked candidates into exactly ALTERNATIVE_COUNT options:
 * valid model picks first, then best-ranked catalog places, then state foods,
 * then clearly labeled generic fallbacks.
 */
export function buildAlternatives(opts: {
  ranked: RankedCandidate[];
  picks: ReroutePick[];
  signal: WeatherSignal;
  outdoor: OutdoorActivity[];
  foods: Array<{ id: string; name: string; description: string | null }>;
  city: string;
  radiusKm: number;
}): RerouteAlternative[] {
  const { ranked, signal, outdoor, city } = opts;
  const byRef = new Map(ranked.map((c) => [c.ref.toUpperCase(), c]));
  const defaultReplaces = (i: number) => {
    const a = outdoor[i] ?? outdoor[0];
    return a ? `${a.slot}: ${a.text}` : '';
  };
  const out: RerouteAlternative[] = [];
  const used = new Set<string>();

  const pushPlace = (c: RankedCandidate, reason: string, replaces: string) => {
    if (used.has(c.id) || out.length >= ALTERNATIVE_COUNT) return;
    used.add(c.id);
    out.push({
      rank: out.length + 1,
      kind: 'place',
      from_catalog: true,
      place_id: c.id,
      food_id: null,
      name: c.name,
      category: c.category,
      lat: c.lat,
      lng: c.lng,
      distance_km: c.distanceKm,
      reason: normalizeReason(reason, signal, c.category),
      replaces: replaces || defaultReplaces(out.length),
    });
  };

  for (const pick of opts.picks) {
    const c = byRef.get(pick.ref.trim().toUpperCase());
    if (c) pushPlace(c, pick.reason, pick.replaces);
  }
  for (const c of ranked) pushPlace(c, templateReason(signal, c.category), '');

  for (const food of opts.foods) {
    if (out.length >= ALTERNATIVE_COUNT) break;
    out.push({
      rank: out.length + 1,
      kind: 'food',
      from_catalog: true,
      place_id: null,
      food_id: food.id,
      name: `Try ${food.name} at a local eatery`,
      category: 'food',
      lat: null,
      lng: null,
      distance_km: null,
      reason: `${weatherPhrase(signal)} — a sit-down meal of a regional dish from the Aaroh food catalog keeps you indoors.`,
      replaces: defaultReplaces(out.length),
    });
  }

  const generic = [
    `Covered market or café in ${city}`,
    `Hotel rest block + indoor shopping in ${city}`,
    `Local cooking class or tea tasting in ${city}`,
  ];
  for (const name of generic) {
    if (out.length >= ALTERNATIVE_COUNT) break;
    out.push({
      rank: out.length + 1,
      kind: 'fallback',
      from_catalog: false,
      place_id: null,
      food_id: null,
      name,
      category: null,
      lat: null,
      lng: null,
      distance_km: null,
      reason:
        `${weatherPhrase(signal)} — not enough indoor catalog places within ` +
        `${opts.radiusKm} km, so this is a generic suggestion (not from the Aaroh catalog).`,
      replaces: defaultReplaces(out.length),
    });
  }
  return out;
}
