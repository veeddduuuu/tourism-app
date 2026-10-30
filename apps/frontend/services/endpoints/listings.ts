import { apiGet } from "../http";
import type { ListingKind, ListingsQuery, ListingsResponse } from "../contracts";

/**
 * GET /listings/hotels | /listings/restaurants. Answers 503 with
 * code "provider_not_configured" until a provider is approved (Gate 4).
 */
export function getListings(
  kind: ListingKind,
  query: ListingsQuery,
  signal?: AbortSignal
): Promise<ListingsResponse> {
  return apiGet<ListingsResponse>(`/listings/${kind}`, { ...query }, { signal });
}
