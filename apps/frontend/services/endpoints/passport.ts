import { apiGet, apiPost } from "../http";
import type {
  CheckInResult,
  ListResponse,
  Paginated,
  Passport,
  PassportVisit,
} from "../contracts";

/** GET /passport — badges, progress, weekly challenge, active policy. */
export function getPassport(signal?: AbortSignal): Promise<Passport> {
  return apiGet<Passport>("/passport", undefined, { signal });
}

/** GET /passport/visits — check-in history, newest first. */
export async function getPassportVisits(
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<Paginated<PassportVisit>> {
  const res = await apiGet<ListResponse<PassportVisit>>(
    "/passport/visits",
    { ...query },
    { signal }
  );
  return { items: res.data, total: res.total, page: res.page, limit: res.limit };
}

/**
 * POST /passport/visits — GPS check-in. The server measures the distance and
 * decides; `visit.status` is "verified" or "rejected" (with a reason).
 */
export function checkInAtPlace(input: {
  placeId: string;
  lat: number;
  lng: number;
  accuracyM: number;
}): Promise<CheckInResult> {
  return apiPost<CheckInResult>("/passport/visits", input);
}
