import { apiGet } from "../http";
import type { ListResponse, Paginated, PlaceVideo, VideosQuery } from "../contracts";

/** GET /videos — approved curated videos, optionally for a place or state. */
export async function getVideos(
  query: VideosQuery = {},
  signal?: AbortSignal
): Promise<Paginated<PlaceVideo>> {
  const res = await apiGet<ListResponse<PlaceVideo>>("/videos", { ...query }, { signal });
  return { items: res.data, total: res.total, page: res.page, limit: res.limit };
}

/** GET /videos/:id */
export function getVideo(id: string, signal?: AbortSignal): Promise<PlaceVideo> {
  return apiGet<PlaceVideo>(`/videos/${encodeURIComponent(id)}`, undefined, { signal });
}
