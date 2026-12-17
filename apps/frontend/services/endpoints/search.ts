import { ApiError, apiGet } from "../http";
import type { SearchQuery, SearchResponse, SearchResults } from "../contracts";

/**
 * GET /search — parallel full-text search across places, foods and festivals.
 * Flattens the `{ query, results }` envelope into a single object.
 */
export async function search(
  query: SearchQuery,
  signal?: AbortSignal
): Promise<SearchResults> {
  const res = await apiGet<SearchResponse>(
    "/search",
    {
      q: query.q,
      types: query.types?.join(","),
      limit: query.limit,
    },
    { signal }
  );

  const groups = [res?.results?.places, res?.results?.foods, res?.results?.festivals];
  if (res?.query !== query.q.trim() || groups.some(items =>
    !Array.isArray(items) || items.some(item =>
      typeof item?.id !== "string" || typeof item.name !== "string"
    )
  )) {
    throw new ApiError("Unexpected search response", 200, { code: "unexpected_response" });
  }

  return {
    query: res.query,
    places: res.results.places ?? [],
    foods: res.results.foods ?? [],
    festivals: res.results.festivals ?? [],
  };
}
