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
