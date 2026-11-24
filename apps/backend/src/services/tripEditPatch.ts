import { z } from 'zod';
import type { CatalogPlace } from './catalogMatch';
import { groundDay } from '../tripPlanner/grounding';
import {
  itineraryPlanSchema,
  type ItineraryDay,
  type ItineraryPlan,
} from '../tripPlanner/types';

/**
 * Structured patch the trip editor model returns (Spec 04). Day-level
 * replacement keeps the model's job small: it only sends the days and fields
 * it changes; the server validates and applies them to a copy of the plan.
 */

const text = (max: number) => z.string().trim().min(1).max(max);

// Unknown keys (e.g. a model-sent `date`) are stripped: dates never change.
export const dayPatchSchema = z
  .object({
    day_index: z.coerce.number().int(),
    theme: text(160).optional(),
    city: text(80).optional(),
    morning: text(600).optional(),
    afternoon: text(600).optional(),
    evening: text(600).optional(),
    meals: z.array(text(160)).max(8).optional(),
    places: z.array(text(120)).max(8).optional(),
    estimated_cost: z.coerce.number().optional(),
    weather_note: z.string().max(300).optional(),
  });

export const tripEditPatchSchema = z.object({
  status: z.enum(['applied', 'clarify', 'refuse', 'needs_regen']),
  reply: z.string().trim().min(1).max(1200),
  days: z.array(dayPatchSchema).max(31).default([]),
  /** Old day indexes in their new order; dates stay in calendar order. */
  reorder: z.array(z.coerce.number().int()).optional(),
  budget_note: z.string().max(300).optional(),
  regen_instruction: z.string().max(400).optional(),
});

export type DayPatch = z.infer<typeof dayPatchSchema>;
export type TripEditPatch = z.infer<typeof tripEditPatchSchema>;

/** Semantic checks zod cannot express. Empty array = patch is applicable. */
export function validatePatch(patch: TripEditPatch, dayCount: number): string[] {
  const errors: string[] = [];
  const seen = new Set<number>();
  for (const d of patch.days) {
    if (d.day_index < 0 || d.day_index >= dayCount) {
      errors.push(`day_index ${d.day_index} is outside 0..${dayCount - 1}`);
    }
    if (seen.has(d.day_index)) errors.push(`day_index ${d.day_index} patched twice`);
    seen.add(d.day_index);
    if (d.estimated_cost != null && (!Number.isFinite(d.estimated_cost) || d.estimated_cost < 0)) {
      errors.push(`day ${d.day_index}: estimated_cost must be a non-negative number`);
    }
    const fields = Object.keys(d).filter((k) => k !== 'day_index');
    if (!fields.length) errors.push(`day ${d.day_index}: no fields to change`);
  }
  if (patch.reorder) {
    const sorted = [...patch.reorder].sort((a, b) => a - b);
    const isPermutation =
      sorted.length === dayCount && sorted.every((v, i) => v === i);
    if (!isPermutation) {
      errors.push(`reorder must list every day index 0..${dayCount - 1} exactly once`);
    }
  }
  const changesSomething =
    patch.days.length > 0 ||
    (patch.reorder?.some((v, i) => v !== i) ?? false) ||
    Boolean(patch.budget_note);
  if (patch.status === 'applied' && !changesSomething) {
    errors.push('patch marked applied but changes nothing');
  }
  return errors;
}

/** Catalog rows already attached to the plan, so kept stops stay grounded. */
export function catalogFromStops(plan: ItineraryPlan): CatalogPlace[] {
  const out = new Map<string, CatalogPlace>();
  for (const day of plan.days) {
    for (const s of day.stops ?? []) {
      if (!s.from_catalog || !s.place_id || out.has(s.place_id)) continue;
      out.set(s.place_id, {
        ref: '',
        id: s.place_id,
        name: s.name,
        category: s.category,
        city: day.city || null,
        cityId: null,
        brief: '',
        lat: s.lat,
        lng: s.lng,
        rating: null,
      });
    }
  }
  return [...out.values()];
}

/**
 * Apply a validated patch to a copy of the itinerary. Changed days are
 * re-grounded against the catalog; the result is re-parsed with the planner's
 * own schema so the stored JSON stays valid.
 */
export function applyPatch(
  itinerary: ItineraryPlan,
  patch: TripEditPatch,
  catalog: CatalogPlace[]
): { itinerary: ItineraryPlan; changedDays: number[] } {
  const original = itinerary.days;
  let days: ItineraryDay[] = original.map((d) => structuredClone(d));
  const changed = new Set<number>();

  if (patch.reorder && patch.reorder.some((v, i) => v !== i)) {
    days = patch.reorder.map((from, i) => ({
      ...structuredClone(original[from]),
      date: original[i].date,
    }));
    patch.reorder.forEach((from, i) => {
      if (from !== i) changed.add(i);
    });
  }

  const regroundCatalog = [...catalog, ...catalogFromStops(itinerary)];
  for (const p of patch.days) {
    const { day_index, ...fields } = p;
    const day = days[day_index];
    const next: ItineraryDay = { ...day, ...fields };
    if (fields.estimated_cost != null) {
      next.estimated_cost = Math.round(fields.estimated_cost * 100) / 100;
    }
    days[day_index] = fields.places ? groundDay({ ...next, stops: [] }, regroundCatalog) : next;
    changed.add(day_index);
  }

  const parsed = itineraryPlanSchema.parse({ ...itinerary, days });
  return { itinerary: parsed, changedDays: [...changed].sort((a, b) => a - b) };
}
