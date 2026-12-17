import { createHash, randomUUID } from 'crypto';
import { z } from 'zod';
import type { PackingList } from '@aaroh/shared';

export const packingMutationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('remove'), itemId: z.string().min(1).max(100) }).strict(),
  z.object({ action: z.literal('check'), itemId: z.string().min(1).max(100), checked: z.boolean() }).strict(),
  z.object({ action: z.literal('add'), name: z.string().trim().min(1).max(120), quantity: z.string().trim().min(1).max(40).default('1') }).strict(),
]);

export function mutateChecklist(list: PackingList, mutation: z.infer<typeof packingMutationSchema>): PackingList {
  if (mutation.action === 'remove') {
    if (!list.items.some(item => item.id === mutation.itemId && item.custom)) throw new Error('Custom item not found');
    return { ...list, items: list.items.filter(item => item.id !== mutation.itemId || !item.custom) };
  }
  if (mutation.action === 'check') {
    if (!list.items.some(item => item.id === mutation.itemId)) throw new Error('Item not found');
    return { ...list, items: list.items.map(item => item.id === mutation.itemId ? { ...item, checked: mutation.checked } : item) };
  }
  if (list.items.length >= 100) throw new Error('Packing list is full (100 items)');
  return { ...list, items: [...list.items, { id: randomUUID(), name: mutation.name, quantity: mutation.quantity, category: 'misc', essential: false, checked: false, custom: true }] };
}

/** Include itinerary and weather, so changed inputs cannot share a cache key. */
export function packingInputHash(trip: { duration: unknown; preferences: unknown; generatedItinerary: unknown }): string {
  return createHash('sha256').update(JSON.stringify([trip.duration, trip.preferences, trip.generatedItinerary])).digest('hex');
}

export function packingContext(trip: { budget?: number | null; duration: number | null; preferences: unknown; generatedItinerary: unknown }) {
  const plan = (trip.generatedItinerary ?? {}) as Record<string, any>;
  const prefs = (trip.preferences ?? {}) as Record<string, any>;
  const days = (plan.itinerary?.days ?? plan.days ?? []) as Record<string, any>[];
  const weather = plan.weather ?? {};
  const hasForecast = /open.?meteo/i.test(weather.source ?? '') && Array.isArray(weather.daily) && weather.daily.length > 0;
  const warnings = hasForecast
    ? ['Weather is the saved trip forecast, not refreshed by Potli. Check current conditions before departure.']
    : ['No verified forecast supplied to Potli. Weather advice is general trip context, not a live forecast.'];
  const start = plan.start_date ?? prefs.start_date ?? prefs.startDate ?? 'unknown';
  const end = plan.end_date ?? prefs.end_date ?? prefs.endDate ?? 'unknown';
  return {
    hasForecast, warnings,
    prompt: JSON.stringify({
      dates: { start, end }, duration: days.length || trip.duration,
      destination: plan.destination ?? prefs.destination ?? 'unknown',
      travelers: prefs.travelers ?? 'unknown', pace: prefs.pace ?? 'unknown',
      budget: plan.budget ?? trip.budget ?? prefs.budget ?? null,
      interests: prefs.interests ?? prefs.travelStyle ?? [],
      weather: { source: weather.source ?? 'unknown', summary: weather.summary ?? 'not available', daily: hasForecast ? weather.daily : [], alerts: weather.alerts ?? [], verifiedForecast: hasForecast },
      days: days.map((day, index) => ({ day: index + 1, date: day.date, city: day.city ?? plan.destination, activities: day.activities ?? [day.morning, day.afternoon, day.evening].filter(Boolean), places: day.places ?? [], weatherNote: day.weather_note })),
      limitations: warnings,
    }),
  };
}
