import { distanceKm, validCoordinates } from "@aaroh/shared";
import type { CatalogCity, Food, Place } from "../services/contracts";
import type { TripPrefs } from "../stores/appStore";

// ---------------------------------------------------------------------------
// Core D18 Types
// ---------------------------------------------------------------------------

export type DurationPreset = "two_hours" | "half_day" | "weekend" | "custom";

export type OutingTransport = "walk" | "auto_cab" | "transit" | "car";

export type OutingRadius = "walking" | "5km" | "one_hour" | "day_away";

export type OutingMood =
  | "nature"
  | "heritage"
  | "food"
  | "photography"
  | "date"
  | "family"
  | "shopping"
  | "culture"
  | "surprise";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface OutingOrigin {
  cityName: string;
  stateName: string | null;
  label: string;
  point: GeoPoint | null;
  source: "city_center" | "landmark" | "gps" | "manual";
}

export interface OutingPreferences {
  originCity: string;
  durationPreset: DurationPreset;
  customMinutes: number;
  transport: OutingTransport;
  radius: OutingRadius;
  budgetInr: number | null; // null = no budget limit
  mood: OutingMood;
  rainMode: boolean;
  startHour: number; // 0..23 local India hour
  weekday: number; // 0 (Sun) .. 6 (Sat)
}

export interface WeatherSummary {
  rainChance: number | null;
  level: string | null;
  title: string | null;
  advice: string | null;
  fetchedAt: string | null;
  source: string | null;
}

export type HoursStatus = "open" | "closed" | "unverified";

export interface TimingsEvaluation {
  status: HoursStatus;
  raw: string | null;
  summary: string;
  nextOpenHint: string | null;
}

export type CostStatus = "verified_within" | "verified_over" | "unverified";

export interface CostEvaluation {
  status: CostStatus;
  verifiedEntryInr: number | null;
  summary: string;
  unverifiedNotes: string[];
}

export type FeasibilityStatus = "feasible" | "partial_evidence" | "infeasible";

export type InfeasibleReason =
  | "closed_now"
  | "exceeds_duration"
  | "outside_radius"
  | "over_budget"
  | "rain_exposed";

export interface TimingBreakdown {
  distanceKm: number | null;
  roadDistanceKm: number | null;
  outboundMin: number | null;
  dwellMin: number;
  returnMin: number | null;
  totalMin: number | null;
  availableMin: number;
  fitsWindow: boolean | null;
}

export interface OutingRecommendation {
  place: Place;
  feasibility: FeasibilityStatus;
  infeasibleReasons: InfeasibleReason[];
  missingEvidence: string[];
  timings: TimingsEvaluation;
  cost: CostEvaluation;
  timing: TimingBreakdown;
  indoorSuitability: "indoor" | "covered" | "outdoor" | "unknown";
  isOverlooked: boolean;
  matchedMoods: OutingMood[];
  whyRecommended: string;
  sourceLabel: string;
  sourceUrl: string | null;
  score: number;
}

export interface OutingPlanSummary {
  feasible: OutingRecommendation[];
  partialEvidence: OutingRecommendation[];
  closedAlternatives: OutingRecommendation[];
  weatherAlternatives: OutingRecommendation[];
  overBudgetOrFar: OutingRecommendation[];
  rainActive: boolean;
  rainReason: string | null;
  durationMinutes: number;
  radiusKm: number;
  recoveryHints: string[];
}

// ---------------------------------------------------------------------------
// Option Catalogs
// ---------------------------------------------------------------------------

export const DURATION_PRESETS: { key: DurationPreset; label: string; minutes: number; hint: string }[] = [
  { key: "two_hours", label: "2 hours", minutes: 120, hint: "Quick local outing" },
  { key: "half_day", label: "Half day", minutes: 240, hint: "4 hours · 1–2 stops" },
  { key: "weekend", label: "Weekend", minutes: 960, hint: "2 days · relaxed pace" },
  { key: "custom", label: "Custom", minutes: 180, hint: "Set your own minutes" },
];

export const TRANSPORT_OPTIONS: {
  key: OutingTransport;
  label: string;
  speedKmh: number;
  oneHourRadiusKm: number;
  note: string;
}[] = [
  { key: "walk", label: "Walking", speedKmh: 4.5, oneHourRadiusKm: 4.5, note: "Zero fare · footpath pace" },
  { key: "auto_cab", label: "Auto / Cab", speedKmh: 20, oneHourRadiusKm: 18, note: "Urban road speed estimate" },
  { key: "transit", label: "Bus / Metro", speedKmh: 22, oneHourRadiusKm: 20, note: "Includes station transfer buffer" },
  { key: "car", label: "Car / Bike", speedKmh: 30, oneHourRadiusKm: 32, note: "Private vehicle estimate" },
];

export const RADIUS_OPTIONS: { key: OutingRadius; label: string; hint: string }[] = [
  { key: "walking", label: "Walking distance", hint: "Up to 2 km" },
  { key: "5km", label: "Within 5 km", hint: "Nearby neighbourhood" },
  { key: "one_hour", label: "Within 1 hour", hint: "By chosen transport" },
  { key: "day_away", label: "Day away", hint: "Up to 120 km" },
];

export const MOOD_OPTIONS: { key: OutingMood; label: string; hint: string }[] = [
  { key: "nature", label: "Nature", hint: "Parks, hills, lakes, ghats" },
  { key: "heritage", label: "Heritage", hint: "Forts, wadas, monuments" },
  { key: "food", label: "Food", hint: "Local tastes & food streets" },
  { key: "photography", label: "Photography", hint: "Light, views & architecture" },
  { key: "date", label: "Date", hint: "Unhurried & scenic spots" },
  { key: "family", label: "Family", hint: "Accessible all-age stops" },
  { key: "shopping", label: "Shopping", hint: "Bazaars, crafts & textiles" },
  { key: "culture", label: "Culture", hint: "Museums, temples & arts" },
  { key: "surprise", label: "Surprise me", hint: "Overlooked picks rotated daily" },
];

export const BUDGET_PRESETS: { value: number | null; label: string }[] = [
  { value: 0, label: "Free (₹0)" },
  { value: 500, label: "₹500" },
  { value: 1500, label: "₹1,500" },
  { value: 5000, label: "₹5,000" },
  { value: null, label: "Any budget" },
];

export const OUTINGS_PREF_KEY = "outings_prefs_v1";

// ---------------------------------------------------------------------------
// Defaults & Preference Serialization
// ---------------------------------------------------------------------------

export function defaultOutingPreferences(now = new Date()): OutingPreferences {
  return {
    originCity: "Pune",
    durationPreset: "two_hours",
    customMinutes: 180,
    transport: "auto_cab",
    radius: "5km",
    budgetInr: 500,
    mood: "heritage",
    rainMode: false,
    startHour: now.getHours(),
    weekday: now.getDay(),
  };
}

export function resolveDurationMinutes(prefs: Pick<OutingPreferences, "durationPreset" | "customMinutes">): number {
  if (prefs.durationPreset === "custom") {
    const clamped = Math.round(Number(prefs.customMinutes));
    if (!Number.isFinite(clamped)) return 180;
    return Math.min(2880, Math.max(30, clamped));
  }
  return DURATION_PRESETS.find((d) => d.key === prefs.durationPreset)?.minutes ?? 120;
}

export function resolveRadiusKm(radius: OutingRadius, transport: OutingTransport): number {
  switch (radius) {
    case "walking":
      return 2;
    case "5km":
      return 5;
    case "one_hour":
      return TRANSPORT_OPTIONS.find((t) => t.key === transport)?.oneHourRadiusKm ?? 18;
    case "day_away":
      return 120;
  }
}

export function parsePreferencesFromParams(
  params: Record<string, string | string[] | undefined>,
  fallback: OutingPreferences,
): OutingPreferences {
  const first = (key: string): string | undefined => {
    const val = params[key];
    return Array.isArray(val) ? val[0] : val;
  };
  const next = { ...fallback };
  const city = first("city")?.trim();
  if (city) next.originCity = city;

  const duration = first("duration");
  if (duration && DURATION_PRESETS.some((d) => d.key === duration)) {
    next.durationPreset = duration as DurationPreset;
  }
  const customMin = Number(first("minutes"));
  if (Number.isFinite(customMin) && customMin >= 30 && customMin <= 2880) {
    next.customMinutes = Math.round(customMin);
  }
  const transport = first("transport");
  if (transport && TRANSPORT_OPTIONS.some((t) => t.key === transport)) {
    next.transport = transport as OutingTransport;
  }
  const radius = first("radius");
  if (radius && RADIUS_OPTIONS.some((r) => r.key === radius)) {
    next.radius = radius as OutingRadius;
  }
  const mood = first("mood");
  if (mood && MOOD_OPTIONS.some((m) => m.key === mood)) {
    next.mood = mood as OutingMood;
  }
  const budgetRaw = first("budget");
  if (budgetRaw !== undefined) {
    if (budgetRaw === "any" || budgetRaw === "") next.budgetInr = null;
    else {
      const parsed = Number(budgetRaw);
      if (Number.isFinite(parsed) && parsed >= 0) next.budgetInr = Math.round(parsed);
    }
  }
  const rain = first("rain");
  if (rain === "1" || rain === "true") next.rainMode = true;
  if (rain === "0" || rain === "false") next.rainMode = false;

  const hour = Number(first("hour"));
  if (Number.isInteger(hour) && hour >= 0 && hour <= 23) next.startHour = hour;

  const day = Number(first("weekday"));
  if (Number.isInteger(day) && day >= 0 && day <= 6) next.weekday = day;

  return next;
}

export function serializeOutingPreferences(prefs: OutingPreferences): string {
  return JSON.stringify(prefs);
}

export function deserializeOutingPreferences(raw: string | null, fallback: OutingPreferences): OutingPreferences {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<OutingPreferences>;
    return {
      originCity: typeof parsed.originCity === "string" && parsed.originCity.trim() ? parsed.originCity.trim() : fallback.originCity,
      durationPreset: DURATION_PRESETS.some((d) => d.key === parsed.durationPreset) ? parsed.durationPreset! : fallback.durationPreset,
      customMinutes: typeof parsed.customMinutes === "number" && Number.isFinite(parsed.customMinutes)
        ? Math.min(2880, Math.max(30, Math.round(parsed.customMinutes)))
        : fallback.customMinutes,
      transport: TRANSPORT_OPTIONS.some((t) => t.key === parsed.transport) ? parsed.transport! : fallback.transport,
      radius: RADIUS_OPTIONS.some((r) => r.key === parsed.radius) ? parsed.radius! : fallback.radius,
      budgetInr: parsed.budgetInr === null
        ? null
        : typeof parsed.budgetInr === "number" && Number.isFinite(parsed.budgetInr) && parsed.budgetInr >= 0
          ? Math.round(parsed.budgetInr)
          : fallback.budgetInr,
      mood: MOOD_OPTIONS.some((m) => m.key === parsed.mood) ? parsed.mood! : fallback.mood,
      rainMode: typeof parsed.rainMode === "boolean" ? parsed.rainMode : fallback.rainMode,
      startHour: fallback.startHour,
      weekday: fallback.weekday,
    };
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// Timings Parsing & Evaluation (Honest: unknown remains unverified)
// ---------------------------------------------------------------------------

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseClockMinutes(hourStr: string, minStr: string | undefined, meridiem: string | undefined): number | null {
  let h = Number(hourStr);
  const m = minStr ? Number(minStr) : 0;
  if (!Number.isFinite(h) || !Number.isFinite(m) || m < 0 || m > 59) return null;
  const mer = meridiem?.toLowerCase();
  if (mer === "am") {
    if (h === 12) h = 0;
    else if (h < 1 || h > 12) return null;
  } else if (mer === "pm") {
    if (h < 1 || h > 12) return null;
    if (h !== 12) h += 12;
  } else if (h < 0 || h > 24) {
    return null;
  }
  return h * 60 + m;
}

function formatClock(minutes: number): string {
  const norm = ((minutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const mer = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${mer}`;
}

export function evaluateTimings(
  rawTimings: string | null | undefined,
  arrivalMinutesOfDay: number,
  dwellMinutes: number,
  weekday: number,
): TimingsEvaluation {
  const raw = rawTimings?.trim() ?? "";
  if (!raw) {
    return {
      status: "unverified",
      raw: null,
      summary: "Opening hours are not verified in the catalog.",
      nextOpenHint: "Confirm timings locally before leaving.",
    };
  }

  const lower = raw.toLowerCase();

  // Check explicit weekday closure, e.g. "Closed Mondays" or "Closed on Tue"
  const closedMatch = lower.match(/closed(?:\s+on)?\s+([a-z,\s&]+)/i);
  if (closedMatch) {
    const clause = closedMatch[1];
    const todayName = WEEKDAYS[weekday] ?? "";
    const todayShort = todayName.slice(0, 3);
    if (todayName && (clause.includes(todayName) || new RegExp(`\\b${todayShort}s?\\b`).test(clause))) {
      const nextDay = WEEKDAY_LABELS[(weekday + 1) % 7];
      return {
        status: "closed",
        raw,
        summary: `Closed on ${WEEKDAY_LABELS[weekday]}s (${raw}).`,
        nextOpenHint: `Try ${nextDay} instead.`,
      };
    }
  }

  if (/\b24\s*hours?\b|\bopen\s*24\b|\ball\s*day\b|\balways\s*open\b/.test(lower)) {
    return {
      status: "open",
      raw,
      summary: `Open 24 hours (${raw}).`,
      nextOpenHint: null,
    };
  }

  let openMin: number | null = null;
  let closeMin: number | null = null;

  if (/sunrise\s*(?:to|-|–|—)\s*sunset/.test(lower)) {
    openMin = 6 * 60;
    closeMin = 18 * 60;
  } else {
    const rangeMatch = lower.match(
      /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/,
    );
    if (rangeMatch) {
      openMin = parseClockMinutes(rangeMatch[1], rangeMatch[2], rangeMatch[3]);
      closeMin = parseClockMinutes(rangeMatch[4], rangeMatch[5], rangeMatch[6]);
    }
  }

  if (openMin === null || closeMin === null || closeMin <= openMin) {
    return {
      status: "unverified",
      raw,
      summary: `Listed as "${raw}" — exact open window could not be verified automatically.`,
      nextOpenHint: "Confirm hours before starting.",
    };
  }

  const minVisit = Math.min(30, dwellMinutes);
  if (arrivalMinutesOfDay < openMin) {
    return {
      status: "closed",
      raw,
      summary: `Opens at ${formatClock(openMin)} (listed: ${raw}).`,
      nextOpenHint: `Plan to arrive after ${formatClock(openMin)}.`,
    };
  }
  if (arrivalMinutesOfDay + minVisit > closeMin) {
    return {
      status: "closed",
      raw,
      summary: `Closes at ${formatClock(closeMin)} — too late for a visit (listed: ${raw}).`,
      nextOpenHint: `Try tomorrow after ${formatClock(openMin)}.`,
    };
  }

  return {
    status: "open",
    raw,
    summary: `Open during your window (${raw}).`,
    nextOpenHint: null,
  };
}

// ---------------------------------------------------------------------------
// Cost Evaluation (Honest: missing price stays unverified)
// ---------------------------------------------------------------------------

export function evaluateCost(
  entryFee: number | null | undefined,
  budgetInr: number | null,
  transport: OutingTransport,
): CostEvaluation {
  const unverifiedNotes: string[] = [];
  if (transport !== "walk") {
    unverifiedNotes.push("Local transport fare and refreshments are not included in catalog entry fees.");
  }

  if (entryFee === null || entryFee === undefined || !Number.isFinite(entryFee)) {
    unverifiedNotes.unshift("Entry fee is missing in the catalog — verify on site.");
    return {
      status: "unverified",
      verifiedEntryInr: null,
      summary: "Entry fee unverified",
      unverifiedNotes,
    };
  }

  const fee = Math.max(0, Math.round(entryFee));
  const feeLabel = fee === 0 ? "Free entry (₹0 verified)" : `₹${fee.toLocaleString("en-IN")} verified entry`;

  if (budgetInr !== null && fee > budgetInr) {
    return {
      status: "verified_over",
      verifiedEntryInr: fee,
      summary: `${feeLabel} · exceeds your ₹${budgetInr.toLocaleString("en-IN")} budget`,
      unverifiedNotes,
    };
  }

  return {
    status: "verified_within",
    verifiedEntryInr: fee,
    summary: budgetInr !== null
      ? `${feeLabel} · within ₹${budgetInr.toLocaleString("en-IN")} budget`
      : feeLabel,
    unverifiedNotes,
  };
}

// ---------------------------------------------------------------------------
// Indoor / Weather Classification
// ---------------------------------------------------------------------------

const INDOOR_KEYWORDS = [
  "museum", "gallery", "palace", "haveli", "library", "planetarium", "aquarium",
  "temple", "shrine", "church", "cathedral", "mosque", "dargah", "gurudwara",
  "monastery", "cave", "caves", "bazaar", "market", "emporium", "cafe", "hall",
  "memorial", "ashram", "wada", "darbar", "mahal",
];

const OUTDOOR_KEYWORDS = [
  "park", "garden", "lake", "hill", "peak", "ghat", "waterfall", "beach",
  "wildlife", "sanctuary", "forest", "dam", "valley", "trek", "trail",
  "viewpoint", "point", "island", "fort", "ruins", "stepwell", "kund", "zoo",
];

export function classifyIndoorSuitability(place: Place): "indoor" | "covered" | "outdoor" | "unknown" {
  const haystack = `${place.category ?? ""} ${place.name} ${place.historyBrief ?? ""}`.toLowerCase();
  const hasIndoor = INDOOR_KEYWORDS.some((kw) => haystack.includes(kw));
  const hasOutdoor = OUTDOOR_KEYWORDS.some((kw) => haystack.includes(kw));
  if (hasIndoor && !hasOutdoor) return "indoor";
  if (hasIndoor && hasOutdoor) return "covered";
  if (hasOutdoor) return "outdoor";
  return "unknown";
}

export function isWeatherRainy(weather: WeatherSummary | null | undefined): { rainy: boolean; reason: string | null } {
  if (!weather) return { rainy: false, reason: null };
  const level = (weather.level ?? "").toLowerCase();
  const title = (weather.title ?? "").toLowerCase();
  const chance = weather.rainChance;
  if ((typeof chance === "number" && chance >= 50) || /rain|storm|shower|monsoon|thunder/.test(`${level} ${title}`)) {
    const chanceText = typeof chance === "number" ? `${chance}% rain chance` : weather.title ?? "rain expected";
    return { rainy: true, reason: `Live forecast shows ${chanceText} (${weather.source ?? "Open-Meteo"}).` };
  }
  return { rainy: false, reason: null };
}

// ---------------------------------------------------------------------------
// Mood Matching & Dwell Time
// ---------------------------------------------------------------------------

const MOOD_KEYWORDS: Record<Exclude<OutingMood, "surprise">, string[]> = {
  nature: ["park", "garden", "hill", "lake", "nature", "waterfall", "ghat", "wildlife", "forest", "beach", "valley", "botanical", "dam", "river"],
  heritage: ["fort", "palace", "monument", "heritage", "wada", "memorial", "tomb", "ruin", "historic", "historical", "stepwell", "arch", "gate", "cave", "caves", "mahal", "citadel"],
  food: ["market", "bazaar", "street", "food", "cafe", "chowk", "peth", "culinary", "bakery", "tea", "spice"],
  photography: ["fort", "ghat", "hill", "view", "lake", "palace", "stepwell", "arch", "temple", "heritage", "garden", "sunrise", "sunset", "architecture"],
  date: ["garden", "lake", "hill", "cafe", "palace", "sunset", "promenade", "heritage", "art", "gallery", "river", "park"],
  family: ["park", "garden", "museum", "planetarium", "zoo", "lake", "temple", "palace", "aquarium", "fort", "memorial"],
  shopping: ["market", "bazaar", "emporium", "craft", "textile", "handloom", "peth", "chowk", "street", "silk"],
  culture: ["museum", "temple", "gallery", "ashram", "monastery", "church", "mosque", "shrine", "theatre", "art", "library", "craft", "heritage", "wada"],
};

export function matchPlaceMoods(place: Place): OutingMood[] {
  const haystack = `${place.category ?? ""} ${place.name} ${place.historyBrief ?? ""}`.toLowerCase();
  const matched: OutingMood[] = [];
  for (const [mood, keywords] of Object.entries(MOOD_KEYWORDS) as [Exclude<OutingMood, "surprise">, string[]][]) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      matched.push(mood);
    }
  }
  return matched;
}

export function estimateDwellMinutes(place: Place, availableMinutes: number): number {
  const haystack = `${place.category ?? ""} ${place.name}`.toLowerCase();
  let base = 45;
  if (/museum|fort|palace|zoo|sanctuary|caves/.test(haystack)) base = 75;
  else if (/garden|park|lake|bazaar|market|ashram|wada/.test(haystack)) base = 50;
  else if (/temple|shrine|church|mosque|viewpoint|gate|memorial/.test(haystack)) base = 35;

  if (availableMinutes <= 120) return Math.min(base, 50);
  if (availableMinutes <= 240) return Math.min(base, 90);
  return base;
}

// ---------------------------------------------------------------------------
// Overlooked Place Detection & Source Attribution
// ---------------------------------------------------------------------------

export function isOverlookedPlace(place: Place, allCityPlaces: Place[]): boolean {
  const sortedByRating = [...allCityPlaces]
    .filter((p) => p.rating !== null)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  const headlineIds = new Set(sortedByRating.slice(0, Math.min(2, sortedByRating.length)).map((p) => p.id));
  if (headlineIds.has(place.id)) return false;
  // Overlooked when not a top-2 headline landmark or has no mainstream rating yet
  return true;
}

export function buildSourceAttribution(place: Place): { label: string; url: string | null } {
  if (place.attribution?.text) {
    return {
      label: place.attribution.text,
      url: place.attribution.url ?? place.wikipediaUrl ?? null,
    };
  }
  if (place.source) {
    return {
      label: `Source: ${place.source}`,
      url: place.wikipediaUrl ?? null,
    };
  }
  if (place.wikipediaUrl) {
    return {
      label: "Source: Aaroh catalog · Wikipedia",
      url: place.wikipediaUrl,
    };
  }
  return {
    label: "Source: Aaroh catalog record",
    url: null,
  };
}

function buildWhyRecommended(
  place: Place,
  mood: OutingMood,
  overlooked: boolean,
  indoor: OutingRecommendation["indoorSuitability"],
  rainActive: boolean,
  timing: TimingBreakdown,
): string {
  const parts: string[] = [];
  if (overlooked) {
    parts.push("Lesser-known catalog pick outside the busiest headline circuit.");
  }
  if (rainActive && (indoor === "indoor" || indoor === "covered")) {
    parts.push("Indoor or sheltered setting suited to rainy weather.");
  }
  if (place.historyBrief?.trim()) {
    const firstSentence = place.historyBrief.trim().split(/(?<=[.!?])\s+/)[0];
    if (firstSentence) parts.push(firstSentence);
  } else if (place.category) {
    parts.push(`Listed under ${place.category}${place.cityName ? ` in ${place.cityName}` : ""}.`);
  }
  if (timing.distanceKm !== null && timing.outboundMin !== null) {
    parts.push(
      `~${timing.roadDistanceKm?.toFixed(1)} km road estimate (~${timing.outboundMin} min each way) from your start point.`,
    );
  }
  if (mood === "surprise" && parts.length === 0) {
    parts.push("Selected for today’s surprise rotation.");
  }
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Main Feasibility & Recommendation Engine
// ---------------------------------------------------------------------------

function dailySeedHash(id: string, daySeed: number): number {
  let h = daySeed;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h % 1000;
}

export function buildOutingPlan(input: {
  places: Place[];
  origin: OutingOrigin;
  prefs: OutingPreferences;
  weather?: WeatherSummary | null;
  today?: Date;
}): OutingPlanSummary {
  const { places, origin, prefs, weather, today = new Date() } = input;
  const durationMinutes = resolveDurationMinutes(prefs);
  const radiusKm = resolveRadiusKm(prefs.radius, prefs.transport);
  const transportMeta = TRANSPORT_OPTIONS.find((t) => t.key === prefs.transport) ?? TRANSPORT_OPTIONS[1];

  const liveRain = isWeatherRainy(weather);
  const rainActive = prefs.rainMode || liveRain.rainy;
  const rainReason = prefs.rainMode
    ? "Rainy-weather filter is on — prioritizing indoor and sheltered stops."
    : liveRain.reason;

  const daySeed = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86_400_000);
  const startMinutesOfDay = prefs.startHour * 60;

  const feasible: OutingRecommendation[] = [];
  const partialEvidence: OutingRecommendation[] = [];
  const closedAlternatives: OutingRecommendation[] = [];
  const weatherAlternatives: OutingRecommendation[] = [];
  const overBudgetOrFar: OutingRecommendation[] = [];

  for (const place of places) {
    const matchedMoods = matchPlaceMoods(place);
    const moodMatch =
      prefs.mood === "surprise" ||
      matchedMoods.includes(prefs.mood) ||
      // Keep food/date/photography inclusive when catalog category is sparse
      (prefs.mood === "photography" && (place.images.length > 0 || matchedMoods.includes("heritage")));

    // If strict mood is chosen and the place doesn't match at all, skip it
    if (!moodMatch) continue;

    const dwellMin = estimateDwellMinutes(place, durationMinutes);
    const missingEvidence: string[] = [];
    const infeasibleReasons: InfeasibleReason[] = [];

    // Distance & travel leg calculation (including return leg!)
    let straightKm: number | null = null;
    let roadKm: number | null = null;
    let outboundMin: number | null = null;
    let returnMin: number | null = null;
    let totalMin: number | null = null;
    let fitsWindow: boolean | null = null;

    if (
      origin.point &&
      validCoordinates(origin.point) &&
      place.lat !== null &&
      place.lng !== null &&
      validCoordinates({ lat: place.lat, lng: place.lng })
    ) {
      straightKm = Number(distanceKm(origin.point, { lat: place.lat, lng: place.lng }).toFixed(2));
      roadKm = Number((straightKm * 1.25).toFixed(2));
      const transferBuffer = prefs.transport === "transit" ? 10 : prefs.transport === "walk" ? 0 : 5;
      outboundMin = Math.max(5, Math.round((roadKm / transportMeta.speedKmh) * 60) + transferBuffer);
      returnMin = outboundMin;
      totalMin = outboundMin + dwellMin + returnMin;
      fitsWindow = totalMin <= durationMinutes;

      if (straightKm > radiusKm) {
        infeasibleReasons.push("outside_radius");
      }
      if (!fitsWindow) {
        infeasibleReasons.push("exceeds_duration");
      }
    } else {
      missingEvidence.push("Coordinates missing — travel time and return leg could not be verified.");
    }

    const timing: TimingBreakdown = {
      distanceKm: straightKm,
      roadDistanceKm: roadKm,
      outboundMin,
      dwellMin,
      returnMin,
      totalMin,
      availableMin: durationMinutes,
      fitsWindow,
    };

    // Hours check at estimated arrival time
    const arrivalMinOfDay = startMinutesOfDay + (outboundMin ?? 15);
    const timings = evaluateTimings(place.timings, arrivalMinOfDay, dwellMin, prefs.weekday);
    if (timings.status === "closed") {
      infeasibleReasons.push("closed_now");
    } else if (timings.status === "unverified") {
      missingEvidence.push("Opening hours not verified in catalog.");
    }

    // Cost check
    const cost = evaluateCost(place.entryFee, prefs.budgetInr, prefs.transport);
    if (cost.status === "verified_over") {
      infeasibleReasons.push("over_budget");
    } else if (cost.status === "unverified") {
      missingEvidence.push("Entry fee not listed in catalog.");
    }

    // Weather check
    const indoorSuitability = classifyIndoorSuitability(place);
    if (rainActive && indoorSuitability === "outdoor") {
      infeasibleReasons.push("rain_exposed");
    }

    const overlooked = isOverlookedPlace(place, places);
    const source = buildSourceAttribution(place);
    const whyRecommended = buildWhyRecommended(place, prefs.mood, overlooked, indoorSuitability, rainActive, timing);

    let feasibility: FeasibilityStatus = "feasible";
    if (infeasibleReasons.length > 0) {
      feasibility = "infeasible";
    } else if (missingEvidence.length > 0) {
      feasibility = "partial_evidence";
    }

    // Scoring: prioritize feasible > partial, overlooked gems, closer distance, rain-safe when raining
    let score = 0;
    if (feasibility === "feasible") score += 100;
    else if (feasibility === "partial_evidence") score += 60;
    if (overlooked) score += 18;
    if (rainActive && indoorSuitability === "indoor") score += 25;
    else if (rainActive && indoorSuitability === "covered") score += 15;
    if (straightKm !== null) score += Math.max(0, 20 - straightKm);
    if (prefs.mood === "surprise") {
      score += (dailySeedHash(place.id, daySeed) / 1000) * 30;
    }

    const rec: OutingRecommendation = {
      place,
      feasibility,
      infeasibleReasons,
      missingEvidence,
      timings,
      cost,
      timing,
      indoorSuitability,
      isOverlooked: overlooked,
      matchedMoods,
      whyRecommended,
      sourceLabel: source.label,
      sourceUrl: source.url,
      score,
    };

    if (feasibility === "feasible") {
      feasible.push(rec);
    } else if (feasibility === "partial_evidence") {
      partialEvidence.push(rec);
    } else if (infeasibleReasons.includes("closed_now")) {
      closedAlternatives.push(rec);
    } else if (infeasibleReasons.includes("rain_exposed")) {
      weatherAlternatives.push(rec);
    } else {
      overBudgetOrFar.push(rec);
    }
  }

  const byScore = (a: OutingRecommendation, b: OutingRecommendation) => b.score - a.score || a.place.name.localeCompare(b.place.name);
  feasible.sort(byScore);
  partialEvidence.sort(byScore);
  closedAlternatives.sort(byScore);
  weatherAlternatives.sort(byScore);
  overBudgetOrFar.sort(byScore);

  // Build honest recovery hints when nothing is fully feasible
  const recoveryHints: string[] = [];
  if (feasible.length === 0 && partialEvidence.length === 0) {
    if (rainActive && weatherAlternatives.length > 0) {
      recoveryHints.push("Rainy-weather filter hid outdoor spots. Switch off the rain filter or try a Culture / Heritage mood for indoor stops.");
    }
    if (closedAlternatives.length > 0) {
      recoveryHints.push("Matching places are closed for your selected time. Try an earlier or next-day start time.");
    }
    if (overBudgetOrFar.length > 0) {
      recoveryHints.push("Matching places exceed your current distance, time window, or budget. Widen the radius, add more time, or raise the budget.");
    }
    if (recoveryHints.length === 0) {
      recoveryHints.push(`No catalog places in ${origin.cityName} match the "${MOOD_OPTIONS.find((m) => m.key === prefs.mood)?.label ?? prefs.mood}" mood right now. Try "Surprise me" or widen to "Day away".`);
    }
  }

  return {
    feasible,
    partialEvidence,
    closedAlternatives,
    weatherAlternatives,
    overBudgetOrFar,
    rainActive,
    rainReason,
    durationMinutes,
    radiusKm,
    recoveryHints,
  };
}

// ---------------------------------------------------------------------------
// Trip Planner Handoff (Uses existing TripPrefs contract; no route editor duplication)
// ---------------------------------------------------------------------------

const MOOD_TO_INTERESTS: Record<OutingMood, string[]> = {
  nature: ["nature", "adventure"],
  heritage: ["monuments", "museums"],
  food: ["food"],
  photography: ["monuments", "nature"],
  date: ["nature", "food"],
  family: ["monuments", "museums", "nature"],
  shopping: ["shopping"],
  culture: ["museums", "temples", "festivals"],
  surprise: ["monuments", "food", "nature"],
};

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function buildTripDraftFromOuting(input: {
  origin: OutingOrigin;
  prefs: OutingPreferences;
  selectedPlace?: Place | null;
  today?: Date;
}): TripPrefs {
  const { origin, prefs, selectedPlace, today = new Date() } = input;
  const start = new Date(today);
  start.setDate(start.getDate() + (prefs.durationPreset === "weekend" ? 3 : 1));
  const days = prefs.durationPreset === "weekend" ? 2 : 1;
  const end = new Date(start);
  end.setDate(end.getDate() + days);

  const cityName = selectedPlace?.cityName || origin.cityName;
  const stateName = selectedPlace?.stateName || origin.stateName;
  const destination = stateName ? `${cityName}, ${stateName}` : cityName;

  const transportMode: TripPrefs["transportMode"] =
    prefs.transport === "car" ? "car" : prefs.transport === "transit" ? "train" : "any";

  return {
    destination,
    origin: origin.cityName,
    startDate: toISODate(start),
    endDate: toISODate(end),
    budget: prefs.budgetInr !== null ? Math.max(500, prefs.budgetInr) : 5000,
    currency: "INR",
    travelers: prefs.mood === "family" ? 4 : prefs.mood === "date" ? 2 : 1,
    pace: prefs.durationPreset === "two_hours" ? "relaxed" : "moderate",
    interests: MOOD_TO_INTERESTS[prefs.mood] ?? ["monuments"],
    stayType: "budget",
    transportMode,
  };
}

export function formatMinutes(min: number | null): string {
  if (min === null || !Number.isFinite(min)) return "Unverified";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rem = min % 60;
  return rem === 0 ? `${h} hr` : `${h} hr ${rem} min`;
}

export function findCityRecord(cities: CatalogCity[], name: string): CatalogCity | undefined {
  const needle = name.trim().toLowerCase();
  if (!needle) return undefined;
  return cities.find((c) => c.name.toLowerCase() === needle) ??
    cities.find((c) => c.name.toLowerCase().startsWith(needle));
}

export function summarizeFoodPairings(foods: Food[], mood: OutingMood): Food[] {
  if (mood !== "food" && mood !== "date" && mood !== "surprise") return [];
  return foods.slice(0, 3);
}
