import type { NearbyCategory, NearbyServices } from "@aaroh/shared";
import { apiGet, apiPost } from "../http";
import type { ListingKind, ListingsQuery, ListingsResponse } from "../contracts";

/**
 * GET /listings/hotels | /listings/restaurants.
 */
export function getListings(
  kind: ListingKind,
  query: ListingsQuery,
  signal?: AbortSignal
): Promise<ListingsResponse> {
  return apiGet<ListingsResponse>(`/listings/${kind}`, { ...query }, { signal });
}

/**
 * POST /trip-companion/nearby — OpenStreetMap essential services within 5 km.
 */
export function getNearbyEssentials(
  lat: number,
  lng: number,
  category: NearbyCategory,
  signal?: AbortSignal
): Promise<NearbyServices> {
  return apiPost<NearbyServices>("/trip-companion/nearby", { lat, lng, category }, { signal, timeoutMs: 18_000 });
}
