export type PackingCategory =
  | 'clothing'
  | 'footwear'
  | 'toiletries'
  | 'health'
  | 'electronics'
  | 'documents'
  | 'accessories'
  | 'misc';

export interface PackingItem {
  id: string;              // uuid — stable for UI checkboxes
  name: string;            // e.g. "Light cotton kurta"
  quantity: string;        // e.g. "2-3", "1 pair"
  category: PackingCategory;
  reason?: string;         // e.g. "Jaipur in March — warm days, cool evenings"
  checked?: boolean;      // persisted on the owner-only saved trip
  custom?: boolean;       // added by the traveller
  essential: boolean;      // passport, meds, chargers, etc.
  weatherLinked?: boolean; // true if derived from forecast
}

export interface PackingList {
  tripId: string;
  title: string;           // e.g. "Rajasthan · 5 days · March"
  summary: string;         // 1–2 sentence overview
  items: PackingItem[];
  tips: string[];          // cultural / practical tips
  warnings: string[];      // monsoon, altitude, temple dress codes, festival crowds
  generatedAt: string;     // ISO 8601
  cached: boolean;         // true if served from DB/Redis without LLM call
  inputHash: string;       // for debugging cache invalidation
}