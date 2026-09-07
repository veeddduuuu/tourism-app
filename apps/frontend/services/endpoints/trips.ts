// Frontend API client to communicate with our new backend trips and packing list routes

import { apiGet, apiPost } from '../http';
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
  const response = await apiPost<any>(`/trips/${tripId}/packing-list`, {}, { signal });
  return response.data;
}

export async function getPackingList(tripId: string, signal?: AbortSignal): Promise<PackingList | null> {
  try {
    const response = await apiGet<any>(`/trips/${tripId}/packing-list`, undefined, { signal });
    return response.data;
  } catch {
    return null;
  }
}