import { apiGet } from "../http";
import type {
  CatalogCity,
  ListResponse,
  NearbyPlace,
  NearbyPlaceRow,
  Paginated,
  Place,
  PlaceRow,
  PlacesQuery,
} from "../contracts";

const num = (v: string | null): number | null =>
  v === null || v === "" ? null : Number(v);

/** Normalises a raw DB row (decimals as strings, images maybe null) into a Place. */
export function toPlace(row: PlaceRow): Place {
  return {
    ...row,
    lat: num(row.lat),
    lng: num(row.lng),
    rating: num(row.rating),
    images: row.images ?? [],
  };
}

/** GET /places — paginated, optionally filtered by state / city / category / search. */
export async function getPlaces(
  query: PlacesQuery = {},
  signal?: AbortSignal
): Promise<Paginated<Place>> {
  const res = await apiGet<ListResponse<PlaceRow>>("/places", { ...query }, { signal });
  return {
    items: res.data.map(toPlace),
    total: res.total,
    page: res.page,
    limit: res.limit,
  };
}

/** GET /places/:id — a single place with its city + state. */
export async function getPlace(id: string, signal?: AbortSignal): Promise<Place> {
  const row = await apiGet<PlaceRow>(`/places/${encodeURIComponent(id)}`, undefined, { signal });
  return toPlace(row);
}

const toNearby = (row: NearbyPlaceRow): NearbyPlace => ({
  ...row,
  lat: Number(row.lat),
  lng: Number(row.lng),
  rating: num(row.rating),
  images: row.images ?? [],
});

/** GET /places/:id/nearby — catalog places closest to this one (real coordinates). */
export async function getNearbyPlaces(
  id: string,
  opts: { radiusKm?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<NearbyPlace[]> {
  const res = await apiGet<{ data: NearbyPlaceRow[] }>(
    `/places/${encodeURIComponent(id)}/nearby`,
    { radius_km: opts.radiusKm, limit: opts.limit },
    { signal }
  );
  return res.data.map(toNearby);
}

/** GET /places/nearby — catalog places around a point (e.g. the user's location). */
export async function getPlacesNear(
  lat: number,
  lng: number,
  opts: { radiusKm?: number; limit?: number; category?: string } = {},
  signal?: AbortSignal
): Promise<NearbyPlace[]> {
  const res = await apiGet<{ data: NearbyPlaceRow[] }>(
    "/places/nearby",
    { lat, lng, radius_km: opts.radiusKm, limit: opts.limit, category: opts.category },
    { signal }
  );
  return res.data.map(toNearby);
}

/** GET /cities — catalog cities (optionally one state), busiest first. */
export async function getCities(state?: string, signal?: AbortSignal): Promise<CatalogCity[]> {
  const res = await apiGet<{ data: CatalogCity[] }>("/cities", { state }, { signal });
  return res.data;
}
