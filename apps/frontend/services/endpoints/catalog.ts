import { apiGet } from '../http';
export interface CatalogStats {
  counts: { states: number; places: number; foods: number; recipes: number; festivals: number; history: number };
  measuredAt: string;
  note: string;
  targets: Record<string, number>;
}
export interface CatalogState {
  id: string; name: string; capital: string | null; region: string | null;
  language: string | null; description: string | null; imageUrl: string | null;
  bestSeason: string | null; source: string | null; placeCount: number;
}
export const getCatalogStats = (signal?: AbortSignal) => apiGet<CatalogStats>('/catalog/stats', undefined, { signal });
export const getCatalogStates = async (signal?: AbortSignal) =>
  (await apiGet<{ data: CatalogState[] }>('/catalog/states', undefined, { signal })).data;
