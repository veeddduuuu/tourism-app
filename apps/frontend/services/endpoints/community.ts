import { apiGet } from "../http";

export type Workshop = {
  id: string;
  artisan: string;
  craft: string;
  city: string;
  source: string;
  startsAt: string;
  endsAt: string;
  inquiryUrl: string;
};

export function getWorkshops(city: string, craft: string, signal: AbortSignal) {
  return apiGet<{ items: Workshop[]; notice: string }>("/karigar/workshops", { city, craft }, { signal });
}

export type ConservationProject = {
  partner: string;
  source: string;
  reviewedAt: string;
  updates: { publishedAt: string; summary: string; source: string }[];
};

export function getConservationProjects(placeId: string, signal: AbortSignal) {
  return apiGet<{ placeId: string; projects: ConservationProject[] }>(`/dharohar/${encodeURIComponent(placeId)}`, undefined, { signal });
}
