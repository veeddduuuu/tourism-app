// Frontend API client to communicate with our new backend trips and packing list routes

import { apiGet, apiPost, apiPatch, ApiError } from '../http';
import type { PackingList } from '@aaroh/shared';

export interface SaveTripPayload {
  budget: number;
  duration: number;
  preferences: any;
  itinerary: any;
}

export async function saveTrip(payload: SaveTripPayload, signal?: AbortSignal) {
  const response = await apiPost<any>('/trips', payload, { signal });
  return response.data;
}

export async function getTrip(tripId: string, signal?: AbortSignal) {
  const response = await apiGet<any>(`/trips/${tripId}`, undefined, { signal });
  return response.data;
}

export async function getOrCreatePackingList(tripId: string, signal?: AbortSignal): Promise<PackingList> {
  const response = await apiPost<{ data: PackingList }>(`/trips/${tripId}/packing-list`, {}, {
    signal,
    timeoutMs: 40_000,
  });
  return response.data;
}

export async function getPackingList(tripId: string, signal?: AbortSignal): Promise<PackingList | null> {
  try {
    const response = await apiGet<{ data: PackingList }>(`/trips/${tripId}/packing-list`, undefined, {
      signal,
      timeoutMs: 20_000,
    });
    return response.data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404 && err.code === "not_generated") return null;
    throw err;
  }
}
export type PackingMutation =
  | { action: 'check'; itemId: string; checked: boolean }
  | { action: 'add'; name: string; quantity?: string }
  | { action: 'remove'; itemId: string };
export async function updatePackingList(tripId: string, mutation: PackingMutation): Promise<PackingList> {
  const response = await apiPatch<{ data: PackingList }>(`/trips/${encodeURIComponent(tripId)}/packing-list`, mutation, {
    timeoutMs: 20_000,
  });
  return response.data;
}
