/**
 * Strongly-typed contracts for the Aaroh backend.
 *
 *  - `*Row` types mirror exactly what each endpoint SELECTs (decimals arrive as
 *    strings from Postgres, jsonb as unknown, etc.).
 *  - Domain models (`Place`, `Food`, …) are the normalised shapes the app should
 *    consume: numbers parsed, images defaulted to arrays.
 *
 * The endpoint modules map `*Row` → domain model, so UI code never touches raw
 * database representations.
 */

// ---------------------------------------------------------------------------
// Envelopes
// ---------------------------------------------------------------------------

/** Shape returned by every paginated list endpoint. */
export interface ListResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/** Normalised pagination result handed to the app. */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

export interface PlaceRow {
  id: string;
  name: string;
  category: string | null;
  lat: string | null;
  lng: string | null;
  rating: string | null;
  entryFee: number | null;
  timings: string | null;
  historyBrief: string | null;
  images: string[] | null;
  wikipediaUrl: string | null;
  cityId: string | null;
  cityName: string | null;
  stateId: string | null;
  stateName: string | null;
  /** Detail only: provenance + credit for the brief/images. */
  source?: string | null;
  updatedAt?: string | null;
  attribution?: PlaceAttribution | null;
}

export interface PlaceAttribution {
  text: string;
  url: string | null;
  license: string | null;
  licenseUrl: string | null;
  imageCredit: string | null;
}

export interface Place {
  id: string;
  name: string;
  category: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  entryFee: number | null;
  timings: string | null;
  historyBrief: string | null;
  images: string[];
  wikipediaUrl: string | null;
  cityId: string | null;
  cityName: string | null;
  stateId: string | null;
  stateName: string | null;
  source?: string | null;
  updatedAt?: string | null;
  attribution?: PlaceAttribution | null;
}

/** GET /places/nearby and /places/:id/nearby rows. */
export interface NearbyPlaceRow {
  id: string;
  name: string;
  category: string | null;
  lat: string;
  lng: string;
  rating: string | null;
  images: string[] | null;
  cityName: string | null;
  distanceKm: number;
}

export interface NearbyPlace {
  id: string;
  name: string;
  category: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  images: string[];
  cityName: string | null;
  distanceKm: number;
}

/** GET /cities — allowlisted catalog cities. */
export interface CatalogCity {
  id: string;
  name: string;
  stateName: string | null;
  lat: string | null;
  lng: string | null;
  placeCount: number;
}

export interface PlacesQuery {
  ids?: string;
  state?: string;
  city?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Foods (+ recipe on detail)
// ---------------------------------------------------------------------------

export interface FoodRow {
  id: string;
  stateId: string | null;
  name: string;
  category: string | null;
  prepTime: number | null;
  difficulty: string | null;
  description: string | null;
  imageUrl: string | null;
  stateName: string | null;
}

export interface RecipeRow {
  source?: string | null;
  ingredients: unknown;
  steps: unknown;
  nutritionalInfo: unknown;
  videoUrl: string | null;
}

export type FoodDetailRow = FoodRow & { recipe: RecipeRow | null };

export interface Food {
  id: string;
  stateId: string | null;
  name: string;
  category: string | null;
  prepTime: number | null;
  difficulty: string | null;
  description: string | null;
  imageUrl: string | null;
  stateName: string | null;
}

export type Recipe = RecipeRow;
export type FoodDetail = Food & { recipe: Recipe | null };

export interface FoodsQuery {
  state?: string;
  category?: "veg" | "non-veg" | "vegan" | "sweet";
  search?: string;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Festivals
// ---------------------------------------------------------------------------

export interface FestivalRow {
  id: string;
  stateId: string | null;
  name: string;
  month: number | null;
  durationDays: number | null;
  description: string | null;
  traditions: string | null;
  isNational: boolean | null;
  stateName: string | null;
  externalId?: string | null;
  source?: string | null;
  updatedAt?: string | null;
}

export type Festival = FestivalRow;

export interface FestivalsQuery {
  month?: number;
  state?: string;
  isNational?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export interface HistoryRow {
  id: string;
  placeId: string | null;
  era: string | null;
  year: number | null;
  eventTitle: string;
  description: string | null;
  mediaUrl: string | null;
  placeName: string | null;
}

export type HistoryEntry = HistoryRow;

/** Timeline filter; "modern" covers the colonial and post-1947 eras. */
export type HistoryPeriod = "all" | "ancient" | "medieval" | "modern";

export interface HistoryQuery {
  era?: "ancient" | "medieval" | "british" | "modern";
  period?: HistoryPeriod;
  placeId?: string;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export interface SearchPlaceHit {
  id: string;
  name: string;
  category: string | null;
  images: string[] | null;
  rating: string | null;
}
export interface SearchFoodHit {
  id: string;
  name: string;
  category: string | null;
  imageUrl: string | null;
}
export interface SearchFestivalHit {
  id: string;
  name: string;
  month: number | null;
  isNational: boolean | null;
}

export interface SearchResponse {
  query: string;
  results: {
    places: SearchPlaceHit[];
    foods: SearchFoodHit[];
    festivals: SearchFestivalHit[];
  };
}

export interface SearchResults {
  query: string;
  places: SearchPlaceHit[];
  foods: SearchFoodHit[];
  festivals: SearchFestivalHit[];
}

export interface SearchQuery {
  q: string;
  types?: Array<"places" | "foods" | "festivals">;
  limit?: number;
}

// ---------------------------------------------------------------------------
// AI Trip planner — embedded multi-agent pipeline on Aaroh backend
// ---------------------------------------------------------------------------

export interface AcceptedFestivalConstraint {
  eventId: string;
  eventName: string;
  locality?: string;
  start: string;
  end: string;
  choice: "include_celebration" | "avoid_affected_areas" | "keep_current_plan";
  accessSummary?: string;
  verifiedOccurrence?: boolean;
}

/** Prefs collected in-app. Mapped 1:1 onto TripPlanRequest. */
export interface TripConstraints {
  allocation?: { stay: number; travel: number };
  arrival?: string;
  departure?: string;
  group?: string;
  food?: string;
  accessibility?: string;
  mustVisit?: string;
  avoid?: string;
  festivals?: AcceptedFestivalConstraint[];
}

export interface TripParams {
  pilgrimage?: "amritsar";
  constraints?: TripConstraints;
  destination: string;
  origin: string;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  travelers: number;
  pace: "relaxed" | "moderate" | "packed";
  interests: string[];
  stayType: "hostel" | "budget" | "boutique" | "luxury" | "apartment" | null;
  transportMode: "any" | "flight" | "train" | "car" | "mixed";
}

export interface TripPlanRequest {
  destination: string;
  origin?: string | null;
  start_date: string;
  end_date: string;
  budget: { amount: number; currency: string };
  travelers?: number;
  preferences?: {
    pilgrimage?: "amritsar";
    constraints?: TripConstraints;
    pace?: "relaxed" | "moderate" | "packed";
    interests?: string[];
    stay_type?: "hostel" | "budget" | "boutique" | "luxury" | "apartment" | null;
    transport_mode?: "any" | "flight" | "train" | "car" | "mixed";
  };
}

export interface WeatherDay {
  date: string;
  condition: string;
  high_c: number;
  low_c: number;
  precipitation_chance: number;
  notes: string;
}

export interface WeatherReport {
  summary: string;
  daily: WeatherDay[];
  alerts: string[];
  packing_tips: string[];
  source?: string;
  resolved_place?: string;
}

export interface SafetyHeadline {
  title: string;
  source: string;
  url: string;
  published_at: string;
}

export interface SafetyReport {
  summary: string;
  risk_level: "low" | "moderate" | "high" | "unknown";
  safe_to_visit: boolean | null;
  concerns: string[];
  recommendations: string[];
  headlines: SafetyHeadline[];
  sources_note: string;
}

export interface TravelLeg {
  mode: string;
  from?: string;
  to?: string;
  from_place?: string;
  to_place?: string;
  duration_hours: number;
  estimated_cost: number;
  notes: string;
}

export interface TravelPlan {
  summary: string;
  to_destination: TravelLeg[];
  local_transport: string[];
  tips: string[];
}

export interface HotelOption {
  name: string;
  area: string;
  type: string;
  nights: number;
  price_per_night: number;
  total_estimate: number;
  why: string;
  pros: string[];
  cons: string[];
}

export interface HotelsPlan {
  summary: string;
  recommendations: HotelOption[];
}

/** A named stop resolved against the places catalog (from_catalog = real Aaroh place). */
export interface ItineraryStop {
  locked?: boolean;
  name: string;
  place_id: string | null;
  from_catalog: boolean;
  category: string | null;
  lat: number | null;
  lng: number | null;
}

export interface ItineraryDay {
  date: string;
  theme: string;
  city?: string;
  morning: string;
  afternoon: string;
  evening: string;
  meals: string[];
  places?: string[];
  /** Present on plans from the grounded planner; absent on older saved trips. */
  stops?: ItineraryStop[];
  estimated_cost: number;
  weather_note: string;
}

export interface ItineraryPlan {
  summary: string;
  days: ItineraryDay[];
}

export interface BudgetBreakdown {
  travel: number;
  lodging: number;
  food: number;
  activities: number;
  misc: number;
  total: number;
  currency: string;
  within_budget: boolean;
  variance: number;
  suggestions: string[];
}

export interface CritiqueIssue {
  severity: "low" | "medium" | "high";
  area: string;
  message: string;
  suggestion: string;
}

export interface Critique {
  overall_score: number;
  strengths: string[];
  issues: CritiqueIssue[];
  revised_priorities: string[];
}

export interface FestivalOverlayItem {
  id: string;
  name: string;
  month: number | null;
  state: string | null;
  national: boolean | null;
  source?: string | null;
}

export interface FestivalOverlay {
  status: string;
  items: FestivalOverlayItem[];
  note?: string;
}

export type FestivalChoice =
  | "include_celebration"
  | "avoid_affected_areas"
  | "keep_current_plan";

export interface CalendarProposal {
  proposalId: string;
  eventId: string;
  eventName: string;
  occurrence: {
    verified: boolean;
    startDate: string;
    endDate: string;
    label?: string;
    uncertain?: boolean;
  };
  source: {
    label: string;
    url?: string;
    freshness?: string;
  };
  locality: {
    city?: string;
    state?: string;
    scope: "city" | "state" | "national";
  };
  start: string;
  end: string;
  affectedStopIds: string[];
  accessEvidence: {
    status: "confirmed" | "unconfirmed" | "none";
    summary: string;
    sourceUrl?: string;
  };
  choice: FestivalChoice;
  tripRevision: string;
  alternatives?: Array<{
    stopId?: string;
    name: string;
    reason: string;
  }>;
}

export interface AcceptedFestivalRecord {
  proposalId: string;
  eventId: string;
  eventName: string;
  choice: FestivalChoice;
  locality: CalendarProposal["locality"];
  start: string;
  end: string;
  occurrence: CalendarProposal["occurrence"];
  source: CalendarProposal["source"];
  accessEvidence: CalendarProposal["accessEvidence"];
  affectedDays: number[];
  appliedAt: string;
}

export interface FestivalUndoSnapshot {
  proposalId: string;
  eventName: string;
  appliedAt: string;
  before: TripPlan;
}

export interface TripPilgrimageGuide {
  circuit?: string;
  title?: string;
  guidance?: string[];
  sources?: Array<{ label?: string; url?: string }>;
}

/** Full multi-agent response from POST /ai/trip/plan */
export interface TripPlan {
  request?: TripPlanRequest;
  edit_undo?: TripPlan;
  festival_overlay?: FestivalOverlay;
  accepted_festivals?: AcceptedFestivalRecord[];
  festival_undo?: FestivalUndoSnapshot;
  pilgrimage?: TripPilgrimageGuide;
  trip_id: string;
  /** ai_trips row id when the plan was saved (signed-in users only). */
  saved_trip_id?: string | null;
  destination: string;
  start_date: string;
  end_date: string;
  summary: string;
  weather: WeatherReport;
  safety: SafetyReport;
  travel: TravelPlan;
  hotels: HotelsPlan;
  itinerary: ItineraryPlan;
  budget: BudgetBreakdown;
  critique: Critique;
  meta: {
    model: string;
    agents: string[];
    generated_at: string;
    grounding?: GroundingStats;
    edit_count?: number;
    last_edited_at?: string;
  };
}

export interface GroundingStats {
  enabled: boolean;
  scope: string[];
  catalog_places: number;
  named_stops: number;
  catalog_stops: number;
  catalog_ratio: number;
  /** Target share of catalog stops (Spec 01 "majority"); absent on older plans. */
  target_ratio?: number;
  meets_target?: boolean;
}

// ---------------------------------------------------------------------------
// Weather reroute (POST /ai/trip/weather-alternatives)
// ---------------------------------------------------------------------------

export interface WeatherSignal {
  provider?: string;
  fetched_at?: string;
  source: "open-meteo" | "assumed" | "unavailable";
  date: string;
  condition: string;
  precipitation_chance: number | null;
  high_c: number | null;
  weather_code: number | null;
  stressed: boolean;
  reasons: string[];
}

export interface WeatherAlternative {
  rank: number;
  kind: "place" | "food" | "fallback";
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

export interface WeatherReroute {
  date: string;
  city: string;
  center: { lat: number; lng: number } | null;
  radius_km: number;
  weather: WeatherSignal;
  outdoor_activities: { slot: string; text: string; signals: string[] }[];
  alternatives: WeatherAlternative[];
  ranking: "llm" | "deterministic" | "none";
  notes: string[];
}

// ---------------------------------------------------------------------------
// Conversational trip editor (POST /ai/trip/:id/edit)
// ---------------------------------------------------------------------------

export interface TripChatMessage {
  role: "user" | "assistant";
  content: string;
  at: string;
  status?: TripEditResult["status"];
  mode?: TripEditResult["mode"];
  changed_days?: number[];
}

export interface TripEditResult {
  trip_id: string;
  status: "proposed" | "applied" | "clarify" | "refuse";
  proposal_id?: string;
  mode: "patch" | "itinerary_regen" | "none";
  reply: string;
  changed_days: number[];
  before: { index: number; day: ItineraryDay }[];
  after: { index: number; day: ItineraryDay }[];
  plan: TripPlan;
  messages: TripChatMessage[];
}

/** @deprecated Old Aaroh backend shape — use TripPlan */
export type TripItinerary = TripPlan;
export type TripPlanResponse = TripPlan;

export interface SavedTrip {
  id: string;
  userId: string | null;
  budget: number | null;
  duration: number | null;
  preferences: unknown;
  generatedItinerary: TripPlan | null;
  createdAt: string | null;
  chatHistory?: TripChatMessage[] | null;
}

/** GET /auth/me — the Aaroh user mapped to the Clerk session. */
export interface AuthUser {
  id: string;
  clerkUserId: string;
  email: string | null;
  name: string | null;
}

export interface AuthSession {
  authenticated: boolean;
  userId: string | null;
  clerkUserId: string | null;
}

// ---------------------------------------------------------------------------
// AI Story (GET /ai/story)
// ---------------------------------------------------------------------------

export interface StorySource {
  type: "place" | "history";
  id: string;
  title: string;
}

export interface Story {
  state: string;
  title: string;
  monument: string;
  narration: string;
  /** Hosted audio narration, or null when none is available. */
  audioUrl: string | null;
  /** Catalog rows the narration was built from (grounded stories). */
  sources?: StorySource[];
  /** false = no catalog material; the story is AI-imagined (see notice). */
  grounded?: boolean;
  notice?: string | null;
}

export interface PlaceHubFood {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  imageUrl: string | null;
  stateName: string | null;
}

export interface PlaceHubPlace {
  id: string;
  name: string;
  category: string | null;
  rating: string | null;
  historyBrief: string | null;
  images: string[] | null;
  cityName: string | null;
  stateName: string | null;
}

export interface PlaceHubHistory {
  id: string;
  era: string | null;
  year: number | null;
  eventTitle: string;
  description: string | null;
  placeName: string | null;
}

export interface PlaceHubFestival {
  id: string;
  name: string;
  month: number | null;
  description: string | null;
  traditions: string | null;
  isNational: boolean | null;
  stateName: string | null;
}

export interface ClothingOutfit {
  id: string;
  name: string;
  region: string;
  description: string;
  tags: string[];
  gender: "anyone" | "women" | "men";
}

export interface PlaceHub {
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
  story: (Pick<Story, "title" | "monument" | "narration" | "audioUrl"> & {
    cached: boolean;
    /** false = not enough catalog material; narration is AI-imagined (see notice). */
    grounded?: boolean;
    notice?: string | null;
    sources?: Story["sources"];
  }) | null;
  foods: PlaceHubFood[];
  relatedPlaces: PlaceHubPlace[];
  history: PlaceHubHistory[];
  festivals: PlaceHubFestival[];
  outfits: ClothingOutfit[];
}

export interface PlaceChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TryOnResult {
  outfit: ClothingOutfit;
  gender: string;
  city: string;
  imageUrl: string;
}

// ---------------------------------------------------------------------------
// Errors — every non-2xx body is { error, code, detail?, requestId }
// ---------------------------------------------------------------------------

export interface ApiErrorBody {
  error: string;
  code: string;
  detail?: unknown;
  requestId?: string;
}

// ---------------------------------------------------------------------------
// Translator (/translation)
// ---------------------------------------------------------------------------

export interface TranslationLanguage {
  code: string;
  name: string;
  nativeName?: string;
  locale?: string;
  defaultScript?: string;
  scripts?: readonly string[];
  direction?: 'ltr' | 'rtl';
  capabilities?: {
    text: 'supported' | 'experimental' | 'unavailable';
    asr: 'supported' | 'experimental' | 'unavailable';
    tts: 'device_dependent';
  };
}

export interface TranslationCapability {
  provider: string;
  configured: boolean;
  supported: boolean;
  status: string;
  detail: string;
  mode?: string;
  textStatus?: 'experimental' | 'unavailable';
  asrSupported?: boolean;
  asrStatus?: 'experimental' | 'unavailable';
  advancedAvailable?: boolean;
  budgetAvailable?: boolean;
  maxInputChars?: number;
  maxAudioSeconds?: number;
}

export interface TranslationResult {
  originalText?: string;
  source: string;
  target: string;
  sourceText: string;
  translatedText: string;
  transliteration?: string | null;
  warnings?: string[];
  model?: string;
  cached?: boolean;
  quality?: 'standard' | 'advanced';
  provenance?: 'ai_generated' | 'identity';
}

export interface SpeechTranslationResult {
  transcript: { language: string; text: string; model?: string; warnings?: string[] };
  translation: TranslationResult;
}

export interface SavedPhrase {
  id: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  transliteration: string | null;
  createdAt: string;
}

export interface NewSavedPhrase {
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  transliteration?: string | null;
}

// ---------------------------------------------------------------------------
// Festival reminders (/reminders)
// ---------------------------------------------------------------------------

export type ReminderDeliveryState = "scheduled" | "cancelled" | "sent";

export interface FestivalReminder {
  id: string;
  festivalId: string;
  festivalName?: string;
  festivalMonth?: number | null;
  remindAt: string;
  timezone: string;
  deliveryState: ReminderDeliveryState;
  note: string | null;
  updatedAt?: string;
}

/** "not_configured" until a notification provider is chosen. */
export type ReminderDelivery = "not_configured" | string;

// ---------------------------------------------------------------------------
// Cultural Passport (/passport)
// ---------------------------------------------------------------------------

export interface PassportBadge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  earned: boolean;
  awardedAt: string | null;
}

export interface PassportChallenge {
  id: string;
  title: string;
  current: number;
  target: number;
  completed: boolean;
  startsAt: string;
  endsAt: string;
}

export interface PassportPolicy {
  version: string;
  /** true while Gate 3 (verification policy) is unresolved. */
  provisional: boolean;
  method: "gps";
  radiusM: number;
  maxAccuracyM: number;
  repeatWindowH: number;
}

export interface Passport {
  placesVisited: number;
  verifiedVisits: number;
  badges: PassportBadge[];
  challenge: PassportChallenge;
  policy: PassportPolicy;
}

export interface PassportVisit {
  id: string;
  placeId: string;
  placeName?: string;
  status: "verified" | "rejected";
  rejectReason: "too_far" | "low_accuracy" | null;
  distanceM: number | null;
  visitedAt: string;
}

export interface CheckInResult {
  visit: PassportVisit;
  duplicate: boolean;
  newlyAwarded: string[];
  passport: Passport;
}

// ---------------------------------------------------------------------------
// Curated place videos (/videos)
// ---------------------------------------------------------------------------

export interface PlaceVideo {
  id: string;
  title: string;
  description: string | null;
  mediaUrl: string;
  thumbnailUrl: string | null;
  captionsUrl: string | null;
  durationS: number | null;
  language: string | null;
  credit: string | null;
  license: string | null;
  placeId: string | null;
  placeName: string | null;
  stateId: string | null;
  stateName: string | null;
}

export interface VideosQuery {
  placeId?: string;
  stateId?: string;
  state?: string;
  page?: number;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Hotels & restaurants (/listings) — provider pending (Gate 4)
// ---------------------------------------------------------------------------

export type ListingKind = "hotels" | "restaurants";

export interface Listing {
  id: string;
  provider: string;
  externalId: string;
  kind: "hotel" | "restaurant";
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  rating: number | null;
  ratingCount: number | null;
  priceLevel: number | null;
  priceText: string | null;
  openNow: boolean | null;
  imageUrl: string | null;
  imageCredit: string | null;
  bookingUrl: string | null;
}

export interface ListingsResponse {
  data: Listing[];
  provider: string;
  attribution: string;
  cached: boolean;
  fetchedAt: string;
  ageS: number;
  stale: boolean;
}

export interface ListingsQuery {
  city?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  openNow?: boolean;
  minRating?: number;
  maxPriceLevel?: number;
  page?: number;
  limit?: number;
}
