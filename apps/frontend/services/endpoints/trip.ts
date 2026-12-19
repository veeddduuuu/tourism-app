/**
 * Multi-agent trip planner client.
 *
 * Calls the Aaroh Express backend (`POST /ai/trip/plan`), which runs the
 * embedded weather ∥ travel ∥ safety → hotels → itinerary → budget → critic pipeline.
 */

import { apiGet, apiPost } from "../http";
import type {
  CalendarProposal,
  ItineraryDay,
  ListResponse,
  SavedTrip,
  TripChatMessage,
  TripEditResult,
  TripParams,
  TripPlanRequest,
  TripPlan,
  WeatherReroute,
} from "../contracts";

/** Convert Aaroh prefs into the trip-planner request body. */
export function toTripPlanRequest(params: TripParams): TripPlanRequest {
  return {
    destination: params.destination,
    origin: params.origin || null,
    start_date: params.startDate,
    end_date: params.endDate,
    budget: {
      amount: params.budget,
      currency: params.currency || "INR",
    },
    travelers: Math.max(1, params.travelers || 1),
    preferences: {
      pilgrimage: params.pilgrimage,
      constraints: params.constraints,
      pace: params.pace || "moderate",
      interests: params.interests ?? [],
      stay_type: params.stayType,
      transport_mode: params.transportMode || "any",
    },
  };
}

/**
 * POST /ai/trip/plan on the Aaroh backend.
 * Longer timeout — several agents run after a parallel fan-out.
 */
export async function planTrip(
  params: TripParams,
  signal?: AbortSignal,
  attemptId?: string
): Promise<TripPlan> {
  const body = toTripPlanRequest(params);
  return apiPost<TripPlan>("/ai/trip/plan", body, {
    signal,
    timeoutMs: 180_000,
    headers: attemptId ? { "Idempotency-Key": attemptId } : undefined,
  });
}

export async function getTripHistory(
  page = 1,
  limit = 20,
  signal?: AbortSignal
): Promise<ListResponse<SavedTrip>> {
  return apiGet<ListResponse<SavedTrip>>(
    "/ai/trip/history",
    { page, limit },
    { signal }
  );
}

export async function getSavedTrip(
  id: string,
  signal?: AbortSignal
): Promise<SavedTrip> {
  return apiGet<SavedTrip>(`/ai/trip/${id}`, undefined, { signal });
}

/**
 * POST /ai/trip/weather-alternatives — indoor/covered catalog swaps for one day.
 * `assumeBadWeather` is a demo/testing override, labeled as such in the response.
 */
export async function getWeatherAlternatives(
  body: {
    day: ItineraryDay;
    destination: string;
    assumeBadWeather?: boolean;
  },
  signal?: AbortSignal
): Promise<WeatherReroute> {
  return apiPost<WeatherReroute>(
    "/ai/trip/weather-alternatives",
    {
      day: body.day,
      destination: body.destination,
      assume_bad_weather: body.assumeBadWeather ?? false,
    },
    { signal, timeoutMs: 45_000 }
  );
}

/**
 * POST /ai/trip/:id/edit — chat edit of a saved trip. `tripId` may be the
 * saved row id or the planner's trip_id.
 */
export async function editTripByChat(
  tripId: string,
  message: string,
  signal?: AbortSignal
): Promise<TripEditResult> {
  return apiPost<TripEditResult>(
    `/ai/trip/${tripId}/edit`,
    { message },
    { signal, timeoutMs: 180_000 }
  );
}

export async function getTripChat(
  tripId: string,
  signal?: AbortSignal
): Promise<{ trip_id: string; messages: TripChatMessage[]; plan?: TripPlan; proposal?: TripEditResult }> {
  return apiGet(`/ai/trip/${tripId}/chat`, undefined, { signal });
}

/** @deprecated Use planTrip — kept so old imports keep compiling. */
export async function planTripItinerary(
  params: TripParams,
  signal?: AbortSignal
): Promise<TripPlan> {
  return planTrip(params, signal);
}

export async function decideTripEdit(tripId: string, action: 'apply' | 'reject' | 'undo', proposal_id?: string): Promise<{plan: TripPlan}> {
  return apiPost(`/ai/trip/${tripId}/edit-decision`, {action, proposal_id});
}

export async function lockTripStop(tripId: string, day: number, name: string, locked: boolean): Promise<{plan: TripPlan}> {
  return apiPost(`/ai/trip/${tripId}/edit-lock`, {day,name,locked});
}

export async function applyFestivalProposal(
  tripId: string,
  proposal: CalendarProposal,
): Promise<{ plan: TripPlan; revision: string }> {
  return apiPost(`/ai/trip/${encodeURIComponent(tripId)}/festival-proposal`, proposal);
}

export async function undoFestivalProposal(
  tripId: string,
  expectedRevision?: string,
): Promise<{ plan: TripPlan; revision: string }> {
  return apiPost(`/ai/trip/${encodeURIComponent(tripId)}/festival-proposal/undo`, {
    expectedRevision,
  });
}
