import { ApiError, apiGet, apiPost } from "../http";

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

export type SafetyPoint = { lat: number; lng: number };
export type SafetyReportKind = "overcharging" | "impersonation" | "ticket_fraud";
type NearbyReports = {
  items: { kind: SafetyReportKind }[];
  radiusM: number;
  windowHours: number;
  notice: string;
};

export function getNearbyReports(point: SafetyPoint, signal: AbortSignal) {
  return apiPost<NearbyReports>("/suraksha/nearby", point, { signal });
}

export async function submitSafetyReport(point: SafetyPoint, kind: SafetyReportKind, signal: AbortSignal) {
  const result = await apiPost<{ id: string; status: "pending_review" }>("/suraksha/reports",
    { ...point, kind, consent: true }, { signal });
  if (result?.status !== "pending_review" || !result.id) {
    throw new ApiError("Report acknowledgement missing", 0, { code: "unexpected_response" });
  }
  return result;
}
