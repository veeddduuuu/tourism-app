import { z } from 'zod';
import {
  resolveCatalogScope,
  retrievePlacesNear,
  retrieveStateFoods,
  type CatalogCity,
} from './catalog';
import {
  ALTERNATIVE_COUNT,
  HEAT_THRESHOLD_C,
  INDOOR_CATEGORIES,
  RAIN_PROBABILITY_THRESHOLD,
  REROUTE_RADIUS_KM,
  REROUTE_WIDE_RADIUS_KM,
  buildAlternatives,
  detectOutdoorActivities,
  rankIndoorCandidates,
  weatherSignal,
  type OutdoorActivity,
  type RankedCandidate,
  type RerouteAlternative,
  type RerouteDay,
  type ReroutePick,
  type WeatherSignal,
} from './weatherRerouteLogic';
import { getTripPlannerLlm } from '../tripPlanner/llm';
import {
  fetchDailyForecast,
  geocode,
  type DailyForecast,
} from '../tripPlanner/tools/weatherOpenMeteo';

/** Weather reroute brain (Spec 03): live forecast + catalog retrieval + LLM ranking. */

export interface RerouteResult {
  date: string;
  city: string;
  center: { lat: number; lng: number } | null;
  radius_km: number;
  /** Active thresholds (env-tunable), so a client can see what triggered the swap. */
  thresholds: { rain_pct: number; heat_c: number; radius_km: number; wide_radius_km: number };
  weather: WeatherSignal;
  outdoor_activities: OutdoorActivity[];
  alternatives: RerouteAlternative[];
  ranking: 'llm' | 'deterministic' | 'none';
  notes: string[];
}

const pickSchema = z.object({
  summary: z.string().default(''),
  alternatives: z
    .array(
      z.object({
        ref: z.string(),
        reason: z.string().default(''),
        replaces: z.string().default(''),
      })
    )
    .default([]),
});

const RANK_SYSTEM =
  'You re-plan one day of an India trip around bad weather. You get the live ' +
  'weather signal, the outdoor-leaning activities on that day, and CANDIDATES ' +
  '(real indoor/covered places from the Aaroh catalog, ref | name | category | ' +
  'distance_km | brief). Pick the best 3 candidates for this weather and day. ' +
  'Only use refs from CANDIDATES. reason: one short sentence that names the ' +
  'weather (e.g. "80% rain") and why this place type works (museum, temple ' +
  'hall, palace interior). replaces: which outdoor activity it replaces ' +
  '("morning: boat ride on Pichola") or "". ' +
  'JSON: {"summary": "...", "alternatives": [{"ref","reason","replaces"}]}.';

async function forecastFor(
  city: string,
  catalogCity: CatalogCity | null,
  date: string
): Promise<{
  center: { lat: number; lng: number } | null;
  forecast: DailyForecast | null;
  note?: string;
}> {
  let place =
    catalogCity?.lat != null && catalogCity.lng != null
      ? {
          name: catalogCity.name,
          latitude: catalogCity.lat,
          longitude: catalogCity.lng,
          country: 'India',
          admin1: catalogCity.stateName ?? '',
        }
      : null;
  if (!place) place = await geocode(city);
  if (!place) return { center: null, forecast: null, note: `could not locate '${city}'` };

  const center = { lat: place.latitude, lng: place.longitude };
  try {
    const tool = await fetchDailyForecast(place, date, date);
    const day = tool.mode === 'forecast' ? tool.daily.find((d) => d.date === date) : undefined;
    if (day) return { center, forecast: day };
    return {
      center,
      forecast: null,
      note: tool.notes[0] ?? tool.raw_error ?? 'no live forecast for this date',
    };
  } catch (err) {
    return {
      center,
      forecast: null,
      note: `forecast failed: ${err instanceof Error ? err.message : err}`,
    };
  }
}

async function rankWithLlm(
  signal: WeatherSignal,
  outdoor: OutdoorActivity[],
  ranked: RankedCandidate[],
  day: RerouteDay
): Promise<ReroutePick[]> {
  const candidates = ranked
    .map(
      (c) =>
        `${c.ref} | ${c.name} | ${c.category ?? 'other'} | ` +
        `${c.distanceKm ?? '?'} | ${c.brief}`
    )
    .join('\n');
  const user =
    `Date: ${day.date}. City: ${day.city ?? ''}. Day theme: ${day.theme ?? ''}.\n` +
    `WEATHER (${signal.source}): ${signal.condition}; ` +
    `rain chance ${signal.precipitation_chance ?? '?'}%; high ${signal.high_c ?? '?'}°C; ` +
    `why flagged: ${signal.reasons.join('; ')}\n` +
    `OUTDOOR ACTIVITIES:\n${
      outdoor.map((a) => `- ${a.slot}: ${a.text}`).join('\n') || '- (none detected)'
    }\n` +
    `CANDIDATES:\n${candidates}`;
  const result = await getTripPlannerLlm('routine').completeJson({
    system: RANK_SYSTEM,
    user,
    schema: pickSchema,
    temperature: 0.2,
  });
  return result.alternatives;
}

export async function planWeatherReroute(opts: {
  day: RerouteDay;
  destination: string;
  assumeBadWeather?: boolean;
}): Promise<RerouteResult> {
  const { day } = opts;
  const city = (day.city || opts.destination).trim();
  const notes: string[] = [];

  const scope = await resolveCatalogScope(city).catch(() => null);
  const catalogCity =
    scope?.cities.find((c) => c.lat != null && c.lng != null) ?? scope?.cities[0] ?? null;

  const { center, forecast, note } = await forecastFor(city, catalogCity, day.date);
  if (note) notes.push(note);
  const signal = weatherSignal(day.date, forecast, {
    assumeBad: opts.assumeBadWeather,
    unavailableNote: note,
  });
  signal.provider = signal.source === 'assumed' ? 'User-requested scenario (not live)' : 'Open-Meteo';
  signal.fetched_at = new Date().toISOString();
  const outdoor = detectOutdoorActivities(day).filter(a => !(day.stops ?? []).some(s => s.locked && a.text.includes(s.name)));

  const base = {
    date: day.date,
    city: catalogCity?.name ?? city,
    center,
    thresholds: {
      rain_pct: RAIN_PROBABILITY_THRESHOLD,
      heat_c: HEAT_THRESHOLD_C,
      radius_km: REROUTE_RADIUS_KM,
      wide_radius_km: REROUTE_WIDE_RADIUS_KM,
    },
    weather: signal,
    outdoor_activities: outdoor,
  };

  if (!signal.stressed) {
    notes.push(
      signal.source === 'unavailable'
        ? 'No live weather signal for this date, so no swaps suggested. Retry closer to the date.'
        : 'Forecast is fine for outdoor plans — no swaps needed.'
    );
    return { ...base, radius_km: REROUTE_RADIUS_KM, alternatives: [], ranking: 'none', notes };
  }
  if (!outdoor.length) {
    notes.push('No clearly outdoor activities detected; alternatives are still offered.');
  }

  const excludeIds = (day.stops ?? [])
    .map((s) => s.place_id)
    .filter((id): id is string => Boolean(id));
  const search = (radiusKm: number) =>
    retrievePlacesNear({
      lat: center?.lat ?? null,
      lng: center?.lng ?? null,
      cityId: catalogCity?.id ?? null,
      radiusKm,
      categories: INDOOR_CATEGORIES,
      excludeIds,
    });

  let radiusKm = REROUTE_RADIUS_KM;
  let nearby = await search(radiusKm).catch((err) => {
    notes.push(`catalog search failed: ${err instanceof Error ? err.message : err}`);
    return [];
  });
  if (
    nearby.length < ALTERNATIVE_COUNT &&
    (center || catalogCity) &&
    REROUTE_WIDE_RADIUS_KM > REROUTE_RADIUS_KM
  ) {
    radiusKm = REROUTE_WIDE_RADIUS_KM;
    nearby = await search(radiusKm).catch(() => nearby);
    notes.push(`Widened search to ${radiusKm} km (few indoor places nearby).`);
  }
  const ranked = rankIndoorCandidates(nearby, radiusKm).slice(0, 10);

  let picks: ReroutePick[] = [];
  let ranking: RerouteResult['ranking'] = 'deterministic';
  if (ranked.length) {
    try {
      picks = await rankWithLlm(signal, outdoor, ranked, { ...day, city: base.city });
      ranking = 'llm';
    } catch (err) {
      notes.push(
        `LLM ranking unavailable, using catalog score order: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  const foods =
    ranked.length < ALTERNATIVE_COUNT && catalogCity?.stateId
      ? await retrieveStateFoods(catalogCity.stateId, ALTERNATIVE_COUNT).catch(() => [])
      : [];

  const alternatives = buildAlternatives({
    ranked,
    picks,
    signal,
    outdoor,
    foods,
    city: base.city,
    radiusKm,
  });
  return { ...base, radius_km: radiusKm, alternatives: alternatives.filter(a => a.kind === 'place' && a.from_catalog), ranking, notes };
}
