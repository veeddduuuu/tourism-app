import { CURATED_BY_ID, HISTORIC_TAJ } from "../../constants/curatedMedia";
import type { CatalogCity, Food, Place, PlaceVideo, PassportChallenge } from "../../services/contracts";
import { coordinates, indiaTime, validRange, type Coordinates, type DateRange, type FeedCard, type Scope, type Topic } from "./feed";

function scope(city?: string | null, state?: string | null): Scope {
  if (city) return { kind: "city", city, state: state ?? undefined };
  return state ? { kind: "state", state } : { kind: "india" };
}

function commonsFile(image: string) {
  const path = image.match(/^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?[0-9a-f]\/([0-9a-f]{2})\/([^/?#]+)/i);
  return path && "https://commons.wikimedia.org/wiki/File:" + path[3];
}

export function placeTopics(place: Pick<Place, "category">): Topic[] {
  const category = place.category?.toLowerCase() ?? "";
  if (/museum|heritage|history|fort|monument|palace|archaeolog/.test(category)) return ["History"];
  if (/park|beach|wildlife|nature|waterfall|trek|lake|garden|hill/.test(category)) return ["Nature"];
  if (/market|shopping|bazaar/.test(category)) return ["Shopping"];
  if (/restaurant|food|cafe/.test(category)) return ["Food"];
  return ["Culture"];
}

export function monthsInSeason(season?: string | null) {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const months = new Set<number>();
  for (const segment of season?.split(",") ?? []) {
    const parts = segment.trim().split(/\s*[–-]\s*/);
    const start = names.indexOf(parts[0]);
    const end = names.indexOf(parts.at(-1)!);
    if (start === -1 || end === -1 || parts.length > 2) continue;
    for (let month = start; ; month = (month + 1) % 12) {
      months.add(month + 1);
      if (month === end) break;
    }
  }
  return [...months];
}

export function cardsForPlace(
  place: Place, options: { saved: boolean; outing: boolean; local: boolean; season?: readonly number[] },
): FeedCard[] {
  const curated = CURATED_BY_ID.get(place.id);
  const puneCover = place.cityName === "Pune" && place.name.toLowerCase() === "shaniwar wada" ? {
    image: require("../../components/explore/shaniwar-wada-cover.jpg"),
    alt: "The illuminated front entrance of Shaniwar Wada",
    credit: "DesiBoy101 · CC BY 4.0", bundled: true,
    creditUrl: "https://commons.wikimedia.org/wiki/File:Front_view_of_Shaniwar_Wada_illuminated.jpg",
  } : undefined;
  const commons = place.images.map(uri => ({ uri, file: commonsFile(uri) })).find(item => item.file);
  const media = puneCover ?? (curated ? {
    image: curated.image, alt: curated.place, bundled: true, credit: curated.author + " · " + curated.license, creditUrl: curated.sourceUrl,
  } : commons ? {
    image: { uri: commons.uri }, alt: place.name, credit: "Wikimedia Commons · Photo licence", creditUrl: commons.file || undefined,
  } : undefined);
  const topics = placeTopics(place);
  const indoors = /museum|gallery/i.test(place.category ?? "");
  const outdoors = topics.includes("Nature") || /fort|market/i.test(place.category ?? "");
  const href = { pathname: "/destination/[id]" as const, params: { id: place.id } };
  const base: FeedCard = {
    kind: "daily", sourceId: place.id, placeId: place.id, title: place.name,
    scope: scope(place.cityName, place.stateName), topics, coordinates: coordinates(place.lat, place.lng), media,
    source: { label: "the Aaroh catalog", url: place.wikipediaUrl ?? undefined },
    action: { label: "Explore " + place.name, href },
    reviewedAt: place.updatedAt?.slice(0, 10),
    season: options.season,
    setting: indoors ? "indoors" : outdoors ? "outdoors" : undefined,
    dayPart: indoors ? "afternoon" : topics.includes("Shopping") ? "evening" : topics.includes("Nature") ? "morning" : undefined,
  };
  const cards: FeedCard[] = [base];
  if (options.saved) cards.push({ ...base, kind: "saved", action: { ...base.action, label: "Reopen " + place.name } });
  if (options.outing && base.coordinates) cards.push({ ...base, kind: "escape",
    action: { label: "View outing", href }, description: place.timings ? "Catalog visiting hours · " + place.timings : undefined });
  if (options.local && place.historyBrief && place.wikipediaUrl) {
    cards.push({ ...base, kind: "tip", placeId: undefined, media: undefined, coordinates: undefined,
      title: "The story of " + place.name,
      description: place.historyBrief + (place.timings ? "\n\nCatalog visiting hours · " + place.timings : ""),
      action: { label: "Read local story", href } });
  }
  return cards;
}

export function foodCard(food: Food): FeedCard {
  const breakfast = /breakfast/i.test(food.description ?? "");
  return { kind: "taste", sourceId: food.id, title: food.name, description: food.description ?? undefined,
    scope: scope(undefined, food.stateName), topics: ["Food"], source: { label: "the Aaroh food catalog" },
    dayPart: breakfast ? "morning" : "afternoon",
    action: { label: "Explore dish", href: { pathname: "/food/[id]", params: { id: food.id } } } };
}

export function videoCard(video: PlaceVideo): FeedCard | undefined {
  if (!video.captionsUrl || !video.mediaUrl || !video.credit || !video.license ||
    !video.durationS || video.durationS > 60) return undefined;
  return { kind: "video", sourceId: video.id, title: video.title, description: video.description ?? undefined,
    scope: scope(undefined, video.stateName), topics: ["Culture", "History"], setting: "indoors",
    source: { label: video.credit + " · " + video.license },
    media: video.thumbnailUrl ? { image: { uri: video.thumbnailUrl }, alt: video.title, credit: video.credit } : undefined,
    action: { label: "Watch with captions", href: { pathname: "/videos", params: { videoId: video.id } } } };
}

// A monthly festival record cannot satisfy this boundary.
export type VerifiedOccurrence = {
  id: string;
  festivalId: string;
  name: string;
  dates: DateRange;
  scope: Exclude<Scope, { kind: "private" }>;
  source: { label: string; url: string };
  coordinates?: Coordinates;
  reviewedAt: string;
};
export function eventCard(occurrence: VerifiedOccurrence): FeedCard | undefined {
  if (!validRange(occurrence.dates) || !/^https:\/\//.test(occurrence.source.url)) return undefined;
  return { kind: "event", sourceId: occurrence.id, title: occurrence.name, topics: ["Events"],
    scope: occurrence.scope, coordinates: occurrence.coordinates, validity: occurrence.dates,
    source: occurrence.source, reviewedAt: occurrence.reviewedAt,
    action: { label: "View occurrence", href: { pathname: "/festival/[id]", params: { id: occurrence.festivalId } } } };
}

export function passportCard(challenge?: PassportChallenge): FeedCard | undefined {
  const start = new Date(challenge?.startsAt ?? "");
  const end = new Date(challenge?.endsAt ?? "");
  if (!challenge || challenge.completed || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) return undefined;
  return { kind: "passport", sourceId: challenge.id, title: challenge.title,
    description: challenge.current + " of " + challenge.target + " verified visits",
    validity: { start: indiaTime(start).day, end: indiaTime(new Date(end.getTime() - 1)).day },
    scope: { kind: "private" }, topics: [], source: { label: "your Cultural Passport" },
    action: { label: "Open challenge", href: { pathname: "/passport", params: { section: "badges" } } } };
}

export function memoryCard(id: string): FeedCard {
  return { kind: "memory", sourceId: id, title: "Revisit a travel memory", scope: { kind: "private" }, topics: [],
    source: { label: "your Safarnama journal" },
    action: { label: "Open private entry", href: { pathname: "/feature/[id]", params: { id: "safarnama", memory: id } } } };
}

export function editorialCards(): FeedCard[] {
  return [
    { kind: "comparison", sourceId: "taj-comparison", title: "The Taj Mahal, then and now",
      scope: scope("Agra", "Uttar Pradesh"), topics: ["History"], setting: "indoors",
      source: { label: HISTORIC_TAJ.author + " · " + HISTORIC_TAJ.license, url: HISTORIC_TAJ.sourceUrl },
      media: { image: HISTORIC_TAJ.image, alt: HISTORIC_TAJ.place, credit: HISTORIC_TAJ.license, creditUrl: HISTORIC_TAJ.sourceUrl },
      action: { label: "Compare photographs", href: "/monument-time" } },
    { kind: "question", sourceId: "ask-bharat-teej", title: "What is Teej?",
      scope: scope("Jaipur", "Rajasthan"), topics: ["Culture", "Events"],
      source: { label: "Ask Bharat" },
      action: { label: "Ask Bharat", href: { pathname: "/ask-bharat", params: { city: "Jaipur" } } } },
    { kind: "question", sourceId: "ask-bharat-shaniwar-wada", title: "History of Shaniwar Wada",
      scope: scope("Pune", "Maharashtra"), topics: ["History", "Culture"],
      source: { label: "Ask Bharat" },
      action: { label: "Ask Bharat", href: { pathname: "/ask-bharat", params: { city: "Pune", place: "Shaniwar Wada", question: "What is the history of Shaniwar Wada in Pune?" } } } },
    { kind: "threads", sourceId: "banarasi-saree", title: "Banarasi saree",
      scope: scope(undefined, "Uttar Pradesh"), topics: ["Culture", "Shopping"],
      source: { label: "Threads of India" },
      action: { label: "Explore garment", href: { pathname: "/feature/[id]", params: { id: "wardrobe", garment: "banarasi-saree", state: "Uttar Pradesh" } } } },
  ];
}

export function cityForFix(cities: CatalogCity[], fix: Coordinates, distance: (a: Coordinates, b: Coordinates) => number) {
  let closest: CatalogCity | undefined;
  let smallest = 25;
  for (const city of cities) {
    const point = coordinates(city.lat, city.lng);
    if (!point) continue;
    const km = distance(fix, point);
    if (km < smallest) { closest = city; smallest = km; }
  }
  return closest;
}
