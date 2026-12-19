import { apiGet } from "../http";

export interface DailyEditorialItem {
  sourceId: string;
  title: string;
  body: string;
  destinationLink: string;
  geographicScope: { city: string | null; state: string | null };
  source: { citations: { title: string; url: string }[] };
}

export function getDailyEditorial(
  context: { city?: string; state?: string },
  signal?: AbortSignal,
) {
  return apiGet<{ items: DailyEditorialItem[] }>(
    "/editorial/daily",
    { ...context, limit: 1, language: "en", quietDay: true },
    { signal },
  );
}

export interface CinemaAssetItem {
  id: string;
  place: string;
  state: string;
  assetPath: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  altText: string;
  relatedHistoryExternalIds: string[];
  relatedStoryIds: string[];
  routes: string[];
}

export function getEditorialCinema(state?: string, signal?: AbortSignal) {
  return apiGet<{ items: CinemaAssetItem[]; total: number }>(
    "/editorial/cinema",
    state ? { state } : undefined,
    { signal },
  );
}
