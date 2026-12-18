import { apiGet, apiPost } from "../http";
import type { PlaceChatMessage, PlaceHub, TryOnResult } from "../contracts";

export async function getPlaceHub(
  query: {
    city: string;
    place?: string;
    destination?: string;
    date?: string;
  },
  signal?: AbortSignal
): Promise<PlaceHub> {
  return apiGet<PlaceHub>("/ai/place-hub", query, { signal, timeoutMs: 60_000 });
}

export async function sendPlaceChat(
  body: {
    city: string;
    place?: string;
    destination?: string;
    date?: string;
    messages: PlaceChatMessage[];
  },
  signal?: AbortSignal
): Promise<{ reply: string; sources?: { type: string; id: string }[] }> {
  return apiPost<{ reply: string; sources?: { type: string; id: string }[] }>("/ai/place-chat", body, {
    signal,
    timeoutMs: 45_000,
  });
}

export async function generateTryOn(
  body: {
    city: string;
    destination?: string;
    outfitId: string;
    gender?: "women" | "men" | "anyone";
  },
  signal?: AbortSignal
): Promise<TryOnResult> {
  return apiPost<TryOnResult>("/ai/try-on", body, { signal, timeoutMs: 20_000 });
}
