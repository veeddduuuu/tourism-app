import { QUICK_PHRASES, type QuickPhrase } from "../constants/quickPhrases";
import type { Place, PlaceHub, TripPlan } from "../services/contracts";
import { cityForDay } from "./itineraryStops";

export interface BriefingCustom {
  title: string;
  detail: string;
  provenance: string;
  sourceUrl?: string;
  verified: boolean;
}

export interface BriefingStory {
  title: string;
  monument: string;
  excerpt: string;
  grounded: boolean;
  sourceLabel: string;
  sourceUrl?: string;
  placeId?: string;
}

export interface BriefingDish {
  id?: string;
  name: string;
  category?: string | null;
  description: string;
  verified: boolean;
  provenance: string;
}

export interface BriefingPhotoSuggestion {
  placeName: string;
  placeId?: string;
  note: string;
  timings?: string | null;
  credit?: string;
  sourceUrl?: string;
  image?: unknown;
}

export interface BriefingPracticalTip {
  text: string;
  source: string;
  verifiedForecast: boolean;
}

export interface BeforeYouGoBriefing {
  city: string;
  destination: string;
  date: string;
  phrases: QuickPhrase[];
  phraseSource: string;
  customs: BriefingCustom[];
  story: BriefingStory | null;
  dish: BriefingDish | null;
  photoSuggestion: BriefingPhotoSuggestion | null;
  practicalTip: BriefingPracticalTip | null;
}

export interface CuratedPhotoLike {
  place: string;
  author: string;
  license: string;
  sourceUrl: string;
  image: unknown;
}

function selectPhrases(plan: TripPlan): QuickPhrase[] {
  const byId = new Map(QUICK_PHRASES.map((p) => [p.id, p]));
  const interests = (plan.request?.preferences?.interests ?? []).map((i) => i.toLowerCase());
  const transport = plan.request?.preferences?.transport_mode;
  const foodConstraint = plan.request?.preferences?.constraints?.food?.toLowerCase() ?? "";

  let thirdId = "water";
  if (foodConstraint.includes("veg") || foodConstraint.includes("jain") || interests.includes("food")) {
    thirdId = "vegetarian";
  } else if (transport === "train") {
    thirdId = "station";
  } else if (interests.includes("shopping")) {
    thirdId = "how-much";
  }

  return ["hello", "thank-you", thirdId]
    .map((id) => byId.get(id))
    .filter((phrase): phrase is QuickPhrase => Boolean(phrase))
    .slice(0, 3);
}

function selectCustoms(plan: TripPlan, placeHub?: PlaceHub | null): BriefingCustom[] {
  const customs: BriefingCustom[] = [];

  if (plan.pilgrimage?.guidance?.length) {
    customs.push({
      title: plan.pilgrimage.title || "Pilgrimage etiquette",
      detail: plan.pilgrimage.guidance[0],
      provenance: "Reviewed pilgrimage guidance",
      sourceUrl: plan.pilgrimage.sources?.[0]?.url,
      verified: true,
    });
  }

  for (const fest of placeHub?.festivals ?? []) {
    if (customs.length >= 2) break;
    const detail = fest.traditions?.trim() || fest.description?.trim();
    if (!detail) continue;
    customs.push({
      title: `${fest.name} traditions`,
      detail,
      provenance: "Aaroh festival catalog",
      verified: true,
    });
  }

  for (const accepted of plan.accepted_festivals ?? []) {
    if (customs.length >= 2) break;
    customs.push({
      title: `${accepted.eventName} etiquette`,
      detail: accepted.accessEvidence.summary,
      provenance: accepted.source.label,
      sourceUrl: accepted.source.url,
      verified: accepted.accessEvidence.status === "confirmed",
    });
  }

  const allStops = plan.itinerary.days.flatMap((d) => d.stops ?? []);
  const hasSacredStop = allStops.some((stop) =>
    /temple|mandir|mosque|masjid|gurudwara|shrine|church|monastery/i.test(
      `${stop.category ?? ""} ${stop.name}`,
    ),
  );
  if (customs.length < 2 && hasSacredStop) {
    customs.push({
      title: "Sacred site dress & footwear",
      detail:
        "Carry socks or a light scarf and plan a few minutes for footwear deposit at temples and shrines. Confirm entry rules at the gate.",
      provenance: "Itinerary stop category (general guidance — confirm locally)",
      verified: false,
    });
  }

  for (const rec of plan.safety?.recommendations ?? []) {
    if (customs.length >= 2) break;
    const trimmed = rec.trim();
    if (!trimmed) continue;
    customs.push({
      title: "Local respect & awareness",
      detail: trimmed,
      provenance: "Trip safety summary",
      verified: false,
    });
  }

  return customs.slice(0, 2);
}

function selectStory(
  plan: TripPlan,
  dayIndex: number,
  catalogPlaces: Map<string, Place>,
  placeHub?: PlaceHub | null,
): BriefingStory | null {
  if (placeHub?.story?.narration?.trim()) {
    return {
      title: placeHub.story.title || `Story of ${placeHub.city}`,
      monument: placeHub.story.monument || placeHub.city,
      excerpt: placeHub.story.narration.trim().slice(0, 260) + (placeHub.story.narration.trim().length > 260 ? "…" : ""),
      grounded: Boolean(placeHub.story.grounded),
      sourceLabel: placeHub.story.grounded
        ? "Grounded in Aaroh catalog sources"
        : placeHub.story.notice || "AI narration — not independently sourced",
    };
  }

  const orderedDays = [
    plan.itinerary.days[dayIndex],
    ...plan.itinerary.days.filter((_, idx) => idx !== dayIndex),
  ].filter(Boolean);

  for (const day of orderedDays) {
    for (const stop of day.stops ?? []) {
      if (!stop.place_id) continue;
      const place = catalogPlaces.get(stop.place_id);
      const brief = place?.historyBrief?.trim();
      if (!brief) continue;
      return {
        title: place!.name,
        monument: place!.name,
        excerpt: brief.slice(0, 260) + (brief.length > 260 ? "…" : ""),
        grounded: Boolean(place?.attribution?.url || place?.wikipediaUrl),
        sourceLabel: place?.attribution?.text
          ? `${place.attribution.text}${place.attribution.license ? ` · ${place.attribution.license}` : ""}`
          : "Aaroh place catalog",
        sourceUrl: place?.attribution?.url || place?.wikipediaUrl || undefined,
        placeId: place!.id,
      };
    }
  }

  return null;
}

function selectDish(
  plan: TripPlan,
  dayIndex: number,
  placeHub?: PlaceHub | null,
): BriefingDish | null {
  const catalogFood = placeHub?.foods?.[0];
  if (catalogFood) {
    return {
      id: catalogFood.id,
      name: catalogFood.name,
      category: catalogFood.category,
      description:
        catalogFood.description?.trim() ||
        `Regional dish associated with ${catalogFood.stateName || placeHub?.city || plan.destination}.`,
      verified: true,
      provenance: "Aaroh food catalog",
    };
  }

  const day = plan.itinerary.days[dayIndex] ?? plan.itinerary.days[0];
  const meal = day?.meals?.find((m) => m.trim().length > 0)?.trim();
  if (meal) {
    return {
      name: meal,
      description: "Listed in your itinerary meal plan. Ingredients and local availability are unverified.",
      verified: false,
      provenance: "Trip itinerary suggestion",
    };
  }

  return null;
}

function selectPhotoSuggestion(
  plan: TripPlan,
  dayIndex: number,
  catalogPlaces: Map<string, Place>,
  curatedById?: Map<string, CuratedPhotoLike>,
): BriefingPhotoSuggestion | null {
  const orderedDays = [
    plan.itinerary.days[dayIndex],
    ...plan.itinerary.days.filter((_, idx) => idx !== dayIndex),
  ].filter(Boolean);

  for (const day of orderedDays) {
    for (const stop of day.stops ?? []) {
      const curated = stop.place_id ? curatedById?.get(stop.place_id) : undefined;
      const place = stop.place_id ? catalogPlaces.get(stop.place_id) : undefined;
      if (curated) {
        return {
          placeName: stop.name,
          placeId: stop.place_id ?? undefined,
          note: place?.timings
            ? `Check listed hours (${place.timings}) and photograph exterior architecture in softer morning or late-afternoon light.`
            : "Confirm camera rules and opening hours at the entrance; softer morning or late-afternoon light highlights stonework.",
          timings: place?.timings ?? null,
          credit: `${curated.author} · ${curated.license}`,
          sourceUrl: curated.sourceUrl,
          image: curated.image,
        };
      }
    }
  }

  const firstCatalogStop = orderedDays
    .flatMap((d) => d.stops ?? [])
    .find((stop) => stop.from_catalog && stop.place_id);

  if (firstCatalogStop) {
    const place = firstCatalogStop.place_id ? catalogPlaces.get(firstCatalogStop.place_id) : undefined;
    return {
      placeName: firstCatalogStop.name,
      placeId: firstCatalogStop.place_id ?? undefined,
      note: place?.timings
        ? `Listed hours: ${place.timings}. Verify photography rules on site before shooting interiors.`
        : "Opening hours and camera rules are unconfirmed in the catalog — check signage on arrival.",
      timings: place?.timings ?? null,
    };
  }

  const fallbackStop = orderedDays[0]?.stops?.[0]?.name || orderedDays[0]?.places?.[0];
  if (fallbackStop) {
    return {
      placeName: fallbackStop,
      note: "Verify entrance photography rules and local hours on site.",
    };
  }

  return null;
}

function selectPracticalTip(plan: TripPlan): BriefingPracticalTip | null {
  const hasVerifiedForecast = /open.?meteo/i.test(plan.weather?.source ?? "");
  if (plan.weather?.alerts?.[0]?.trim()) {
    return {
      text: plan.weather.alerts[0].trim(),
      source: hasVerifiedForecast ? "Saved Open-Meteo forecast" : "Seasonal weather note",
      verifiedForecast: hasVerifiedForecast,
    };
  }
  if (plan.travel?.tips?.[0]?.trim()) {
    return {
      text: plan.travel.tips[0].trim(),
      source: "Trip travel plan",
      verifiedForecast: false,
    };
  }
  if (plan.weather?.packing_tips?.[0]?.trim()) {
    return {
      text: plan.weather.packing_tips[0].trim(),
      source: hasVerifiedForecast ? "Saved Open-Meteo forecast" : "Seasonal weather outlook",
      verifiedForecast: hasVerifiedForecast,
    };
  }
  if (plan.safety?.recommendations?.[0]?.trim()) {
    return {
      text: plan.safety.recommendations[0].trim(),
      source: "Trip safety summary",
      verifiedForecast: false,
    };
  }
  return null;
}

/**
 * Assemble a grounded Before-You-Go Briefing:
 * up to 3 phrases, 2 customs, 1 story, 1 dish, 1 photo suggestion, and 1 practical tip.
 * Never fabricates missing catalog records, hours, or forecasts.
 */
export function buildBeforeYouGoBriefing(input: {
  plan: TripPlan;
  dayIndex?: number;
  catalogPlaces?: Map<string, Place>;
  placeHub?: PlaceHub | null;
  curatedById?: Map<string, CuratedPhotoLike>;
}): BeforeYouGoBriefing {
  const index = Math.max(0, Math.min(input.dayIndex ?? 0, input.plan.itinerary.days.length - 1));
  const day = input.plan.itinerary.days[index] ?? input.plan.itinerary.days[0];
  const city = day ? cityForDay(day, input.plan.destination) : input.plan.destination;
  const catalog = input.catalogPlaces ?? new Map<string, Place>();

  return {
    city,
    destination: input.plan.destination,
    date: day?.date ?? input.plan.start_date,
    phrases: selectPhrases(input.plan),
    phraseSource: "Offline English → Hindi phrasebook",
    customs: selectCustoms(input.plan, input.placeHub),
    story: selectStory(input.plan, index, catalog, input.placeHub),
    dish: selectDish(input.plan, index, input.placeHub),
    photoSuggestion: selectPhotoSuggestion(input.plan, index, catalog, input.curatedById),
    practicalTip: selectPracticalTip(input.plan),
  };
}
