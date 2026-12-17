import type { TripMemory } from './memory';
import type { BudgetBreakdown } from './types';

/** Tell agents how to split a hard budget (targets; final total is enforced). */
export function envelopeHint(
  cap: number,
  currency: string,
  nights: number,
  travelers: number,
  allocation?: { stay: number; travel: number }
): string {
  const lodging = nights > 0 ? cap * (allocation?.stay ?? 35) / 100 : 0;
  const travel = cap * (allocation?.travel ?? 25) / 100;
  const dailyPool = cap - lodging - travel;
  const perNight = lodging / Math.max(nights, 1);
  const perDay = dailyPool / (nights + 1);
  return (
    `STRICT HARD CAP: total spend MUST be ≤ ${cap.toFixed(0)} ${currency} ` +
    `for ${travelers} traveler(s). Never exceed this. Suggested split: ` +
    `lodging ≤${lodging.toFixed(0)} (~${perNight.toFixed(0)}/night), ` +
    `intercity travel ≤${travel.toFixed(0)} (pick ONE mode, not flight+train both), ` +
    `food+activities ≤${dailyPool.toFixed(0)} (~${perDay.toFixed(0)}/day). ` +
    'Prefer cheaper options when the cap is tight. No luxury spas/golf unless they fit.'
  );
}

export function remainingDailyHint(memory: TripMemory): string {
  const r = memory.request;
  const cap = r.budget.amount;
  const travel = selectedTravelCost(memory);
  const lodging = selectedLodgingCost(memory);
  const remaining = Math.max(cap - travel - lodging, 0);
  const days = tripNights(memory) + 1;
  const perDay = remaining / Math.max(days, 1);
  return (
    `REMAINING for food+activities after travel+lodging: ` +
    `${remaining.toFixed(0)} ${r.budget.currency} total ` +
    `(~${perDay.toFixed(0)}/day across ${days} day(s)). Do not exceed this pool.`
  );
}

function nights(memory: TripMemory): number {
  const r = memory.request;
  const start = Date.parse(r.start_date + 'T00:00:00Z');
  const end = Date.parse(r.end_date + 'T00:00:00Z');
  return Math.max((end - start) / 86_400_000, 0);
}

export function selectedTravelCost(memory: TripMemory): number {
  if (!memory.travel?.to_destination?.length) return 0;
  return Math.min(...memory.travel.to_destination.map((leg) => leg.estimated_cost));
}

export function selectedLodgingCost(memory: TripMemory): number {
  if (!memory.hotels?.recommendations?.length) return 0;
  return Math.min(...memory.hotels.recommendations.map((h) => h.total_estimate));
}

export function dailyCosts(memory: TripMemory): number {
  if (!memory.itinerary) return 0;
  return memory.itinerary.days.reduce((sum, d) => sum + d.estimated_cost, 0);
}

/** Sum real plan numbers; split daily pool 50/50 food vs activities. */
export function reconcileBudget(
  memory: TripMemory,
  suggestions: string[] = []
): BudgetBreakdown {
  const r = memory.request;
  const travel = selectedTravelCost(memory);
  const lodging = selectedLodgingCost(memory);
  const daily = dailyCosts(memory);
  const food = daily * 0.5;
  const activities = daily * 0.5;
  const misc = 0;
  const total = travel + lodging + food + activities + misc;
  const cap = r.budget.amount;
  const variance = total - cap;
  return {
    travel: Math.round(travel * 100) / 100,
    lodging: Math.round(lodging * 100) / 100,
    food: Math.round(food * 100) / 100,
    activities: Math.round(activities * 100) / 100,
    misc: Math.round(misc * 100) / 100,
    total: Math.round(total * 100) / 100,
    currency: r.budget.currency,
    within_budget: Math.round(total * 100) / 100 <= Math.round(cap * 100) / 100,
    variance: Math.round(variance * 100) / 100,
    suggestions,
  };
}

export function tripNights(memory: TripMemory): number {
  return nights(memory);
}
