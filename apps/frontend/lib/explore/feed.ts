import type { Href } from "expo-router";
import type { ImageSourcePropType } from "react-native";

export const VIEWS = ["For you", "Nearby", "Weekend", "India"] as const;
export type ViewName = typeof VIEWS[number];
export type Topic = "Food" | "History" | "Events" | "Nature" | "Culture" | "Shopping";
export const TOPICS: readonly Topic[] = ["Food", "History", "Events", "Nature", "Culture", "Shopping"];

export type FeedKind =
  | "daily" | "event" | "comparison" | "video" | "tip" | "taste"
  | "question" | "saved" | "escape" | "threads" | "passport" | "memory";

export type Coordinates = { lat: number; lng: number };
export type DateRange = { start: string; end: string };
export type Scope =
  | { kind: "city"; city: string; state?: string }
  | { kind: "state"; state: string }
  | { kind: "india" }
  | { kind: "private" };

export type FeedCard = {
  kind: FeedKind;
  sourceId: string;
  title: string;
  scope: Scope;
  source: { label: string; url?: string };
  action: { label: string; href?: Href };
  topics: readonly Topic[];
  description?: string;
  media?: { image: ImageSourcePropType; alt: string; credit?: string; creditUrl?: string; bundled?: boolean };
  coordinates?: Coordinates;
  placeId?: string;
  reviewedAt?: string;
  validity?: DateRange;
  season?: readonly number[];
  unavailable?: boolean;
  setting?: "outdoors" | "indoors";
  dayPart?: "morning" | "afternoon" | "evening";
};

export type Feedback = {
  hidden: readonly string[];
  visited: readonly string[];
  interactions: Partial<Record<Topic, number>>;
};

export type FeedContext = {
  view: ViewName;
  day: string;
  hour: number;
  revision: number;
  city?: string;
  state?: string;
  regionStates?: readonly string[];
  origin?: Coordinates;
  radiusKm: number;
  dates?: DateRange;
  savedOnly: boolean;
  category?: Topic;
  interests: readonly Topic[];
  feedback: Feedback;
  saved: readonly string[];
  savedTopics: readonly Topic[];
  rain?: boolean;
  trip?: { destinations: readonly string[]; phase: "preparing" | "active" | "returned"; dates: DateRange };
};

export type RankedCard = { card: FeedCard; reason: string; score: number; km?: number };

const indiaClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "numeric", hourCycle: "h23",
});
export function indiaTime(now: Date) {
  const parts = Object.fromEntries(indiaClock.formatToParts(now).map(({ type, value }) => [type, value]));
  return { day: [parts.year, parts.month, parts.day].join("-"), hour: Number(parts.hour) };
}
export function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validRange(dates: DateRange) {
  return isoDate(dates.start) && isoDate(dates.end) && dates.start <= dates.end;
}
export function weekendDates(day: string): DateRange {
  const start = new Date(day + "T00:00:00Z");
  const weekday = start.getUTCDay();
  start.setUTCDate(start.getUTCDate() + (weekday === 0 ? -1 : 6 - weekday));
  const end = new Date(start.getTime() + 86_400_000);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
export function displayDate(day: string) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}
const intersects = (a: DateRange, b: DateRange) => a.start <= b.end && b.start <= a.end;
const equal = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function coordinates(lat: number | string | null, lng: number | string | null): Coordinates | undefined {
  if (lat == null || lng == null || lat === "" || lng === "") return undefined;
  lat = Number(lat);
  lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return { lat, lng };
}

export function distanceKm(a: Coordinates, b: Coordinates) {
  const radians = Math.PI / 180;
  const halfLat = (b.lat - a.lat) * radians / 2;
  const halfLng = (b.lng - a.lng) * radians / 2;
  const h = Math.sin(halfLat) ** 2 + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(halfLng) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function cardKey(card: FeedCard) {
  return card.placeId ? "place:" + card.placeId : card.kind + ":" + card.sourceId;
}
export function scopeLabel(scope: Scope) {
  switch (scope.kind) {
    case "city": return [scope.city, scope.state].filter(Boolean).join(", ");
    case "state": return scope.state + " · State";
    case "india": return "India";
    case "private": return "Private · This device";
  }
}

function eligible(card: FeedCard, c: FeedContext, km?: number) {
  if (card.unavailable || c.feedback.hidden.includes(cardKey(card))) return false;
  if (card.placeId && c.feedback.visited.includes(card.placeId)) return false;
  if (card.kind === "event" && !card.validity) return false;
  if (card.kind === "passport" && card.validity && c.day < card.validity.start) return false;
  if (card.validity && (!validRange(card.validity) || card.validity.end < c.day ||
    (c.dates && !intersects(card.validity, c.dates)))) return false;
  if (c.savedOnly && (!card.placeId || !c.saved.includes(card.placeId))) return false;
  if (c.category && !card.topics.includes(c.category)) return false;
  if (card.kind === "saved" && (!card.placeId || !c.saved.includes(card.placeId))) return false;
  const state = card.scope.kind === "city" || card.scope.kind === "state" ? card.scope.state : undefined;
  if (c.regionStates && !c.regionStates.some(region => equal(region, state))) return false;

  if (c.view === "Nearby" || c.view === "Weekend") {
    if (card.kind === "event" && card.scope.kind !== "city") return false;
    if (c.view === "Nearby" && km !== undefined) return km <= c.radiusKm;
    // Confirmed citywide events may lack a precise venue. A radius cannot establish
    // proximity for state-wide content or for an undated festival guide.
    if (card.kind === "event") return km !== undefined ? km <= c.radiusKm
      : card.scope.kind === "city" && equal(card.scope.city, c.city) && (!c.state || equal(card.scope.state, c.state));
    return c.view === "Weekend" && card.kind === "escape" && km !== undefined && km <= c.radiusKm;
  }
  if (c.view === "India" && card.scope.kind === "private") return false;
  if (card.kind === "escape" && (km === undefined || km < 5 || km > c.radiusKm)) return false;
  return true;
}

function timeSignal(card: FeedCard, c: FeedContext) {
  if (card.kind === "event") return { score: 1, reason: "A sourced event in this date window." };
  const friday = new Date(c.day + "T00:00:00Z").getUTCDay() === 5;
  if (card.kind === "escape" && (friday || c.view === "Weekend"))
    return { score: 1, reason: "Within your weekend radius." };
  if (c.rain !== undefined && card.setting) {
    if (c.rain) return { score: card.setting === "indoors" ? 1 : 0,
      reason: card.setting === "indoors" ? "An indoor idea for a rainy forecast." : "" };
  }
  const period = c.hour < 12 ? "morning" : c.hour < 17 ? "afternoon" : "evening";
  if (card.dayPart) return { score: Number(card.dayPart === period),
    reason: card.dayPart === period ? "An idea for this " + period + "." : "" };
  if (card.season?.length) {
    const inSeason = card.season.includes(Number((c.dates?.start ?? c.day).slice(5, 7)));
    return { score: Number(inSeason), reason: inSeason ? "Within the region’s suggested season." : "" };
  }
  return undefined;
}

function scoreCard(card: FeedCard, c: FeedContext, km?: number): RankedCard {
  const signals: { weight: number; value: number; reason: string }[] = [];
  const add = (weight: number, value: number, reason: string) => signals.push({ weight, value, reason });
  const local = card.scope.kind === "city" && equal(card.scope.city, c.city) && (!c.state || equal(card.scope.state, c.state));
  const state = card.scope.kind === "state" || card.scope.kind === "city" ? card.scope.state : undefined;
  if (c.city || c.state || c.origin) {
    const proximity = km === undefined ? 0 : Math.max(0, 1 - km / c.radiusKm);
    const regional = equal(state, c.state);
    add(25, local ? 1 : Math.max(proximity, regional ? 0.55 : 0),
      local ? "In " + c.city + "." : proximity > 0.55 ? "Close to your selected starting point."
        : regional ? "From elsewhere in your state." : "");
  }
  const timing = timeSignal(card, c);
  if (timing) add(20, timing.score, timing.reason);
  const interest = card.topics.find(topic => c.interests.includes(topic));
  if (c.interests.length) add(15, Number(!!interest), interest ? "Matches your interest in " + interest.toLowerCase() + "." : "");
  const saved = !!card.placeId && c.saved.includes(card.placeId);
  const familiar = card.topics.some(topic => c.savedTopics.includes(topic));
  const interaction = Math.max(0, ...card.topics.map(topic => c.feedback.interactions[topic] ?? 0));
  if (c.saved.length || Object.keys(c.feedback.interactions).length)
    add(15, saved ? 1 : Math.max(familiar ? 0.6 : 0, interaction / 5),
      saved ? "From your saved places." : familiar || interaction > 0 ? "Related to things you’ve explored or saved." : "");
  if (c.trip && card.scope.kind !== "private") {
    const matches = c.trip.destinations.some(destination => equal(destination, state) ||
      (card.scope.kind === "city" && equal(destination, card.scope.city)));
    const datesMatch = !card.validity || intersects(card.validity, c.trip.dates);
    add(10, Number(matches && datesMatch && c.trip.phase !== "returned"),
      matches && datesMatch ? c.trip.phase === "active" ? "Near your current trip." :
        c.trip.phase === "preparing" ? "For your upcoming trip." : "" : "");
  }
  if (c.trip?.phase === "returned" && card.kind === "memory") add(10, 1, "Revisit a memory after your trip.");
  if (card.reviewedAt && isoDate(card.reviewedAt) && card.reviewedAt <= c.day) {
    const age = (Date.parse(c.day) - Date.parse(card.reviewedAt)) / 86_400_000;
    add(10, Math.max(0, 1 - age / 180), age <= 30 ? "Recently reviewed." : "");
  }
  const unexpected = card.topics.length > 0 && !interest && !familiar && !interaction &&
    (c.interests.length > 0 || c.savedTopics.length > 0 || !!c.state) && !equal(state, c.state);
  add(5, Number(unexpected), unexpected ? "A discovery beyond your usual picks." : "");
  const weight = signals.reduce((total, signal) => total + signal.weight, 0);
  const score = signals.reduce((total, signal) => total + signal.value * signal.weight, 0) / weight;
  const reason = signals.filter(signal => signal.reason).sort((a, b) => b.weight * b.value - a.weight * a.value)[0]?.reason;
  return { card, km, score, reason: reason ?? (card.kind === "daily" ? "Today’s rotation from the Aaroh catalog." : "From " + card.source.label + ".") };
}

function dailyOrder(text: string) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export function rankFeed(cards: readonly FeedCard[], c: FeedContext): RankedCard[] {
  const seed = c.day + ":" + c.revision + ":";
  const compare = (a: RankedCard, b: RankedCard) => {
    const distance = c.view === "Nearby" ? (a.km ?? Infinity) - (b.km ?? Infinity) : 0;
    return distance || b.score - a.score ||
      dailyOrder(cardKey(a.card) + seed) - dailyOrder(cardKey(b.card) + seed) ||
      a.card.sourceId.localeCompare(b.card.sourceId) || a.card.kind.localeCompare(b.card.kind);
  };
  const byIdentity = new Map<string, RankedCard>();
  const covers: RankedCard[] = [];
  for (const card of cards) {
    const km = c.origin && card.coordinates ? distanceKm(c.origin, card.coordinates) : undefined;
    if (!eligible(card, c, km)) continue;
    const item = scoreCard(card, c, km);
    if (card.kind === "daily" && card.media) covers.push(item);
    const key = cardKey(card);
    const previous = byIdentity.get(key);
    const savedVariant = c.savedOnly || c.view === "For you" || c.view === "India";
    const preference = savedVariant ? Number(card.kind === "saved") - Number(previous?.card.kind === "saved") : 0;
    if (!previous || preference > 0 || (preference === 0 && compare(item, previous) < 0)) byIdentity.set(key, item);
  }
  const remaining = [...byIdentity.values()].sort(compare);
  const result: RankedCard[] = [];
  if ((c.view === "For you" || c.view === "India") && !c.savedOnly && !c.category) {
    const local = covers.filter(({ card }) => card.scope.kind === "city" && equal(card.scope.city, c.city));
    const bundled = covers.filter(({ card }) => card.media?.bundled);
    const pool = [...(local.length ? local : bundled.length ? bundled : covers)].sort((a, b) => a.card.sourceId.localeCompare(b.card.sourceId));
    const dayIndex = Math.floor(Date.parse(c.day) / 86_400_000);
    const cover = pool[(dayIndex + c.revision) % pool.length];
    if (cover) {
      const index = remaining.findIndex(item => cardKey(item.card) === cardKey(cover.card));
      if (index >= 0) remaining.splice(index, 1);
      result.push(cover);
    }
  }
  while (remaining.length) {
    const last = result.at(-1)?.card.kind;
    const allowSurprise = (c.view === "For you" || c.view === "India") && result.length === 5 && !c.savedOnly && !c.category;
    const surprise = allowSurprise ? remaining.findIndex(({ card }) => card.scope.kind !== "private" &&
      card.topics.length && !card.topics.some(topic => c.interests.includes(topic) || c.savedTopics.includes(topic)) &&
      card.scope.kind !== "india" && !equal(card.scope.state, c.state) &&
      (last !== card.kind || result.at(-2)?.card.kind !== last)) : -1;
    const varied = c.view !== "Nearby" && last && result.at(-2)?.card.kind === last ? remaining.findIndex(item => item.card.kind !== last) : -1;
    const [next] = remaining.splice(surprise >= 0 ? surprise : varied >= 0 ? varied : 0, 1);
    result.push(surprise >= 0 ? { ...next, reason: c.view === "India" ? "A different part of India to explore." :
      "A discovery beyond your usual picks." } : next);
  }
  return result;
}
