import { BaseAgent } from './base';
import { envelopeHint, remainingDailyHint, tripNights } from '../budgetMath';
import { groundItinerary } from '../grounding';
import type { TripMemory } from '../memory';
import type { ItineraryPlan } from '../types';
import { itineraryPlanSchema, itineraryScheduleSchema } from '../types';
import { catalogPromptLines } from '../../services/catalogMatch';

export class ItineraryAgent extends BaseAgent<ItineraryPlan> {
  readonly name = 'itinerary';
  readonly outputSchema = itineraryPlanSchema;
  readonly systemPrompt =
    'You are an itinerary designer. Build a realistic day-by-day plan ' +
    'using weather, lodging area, and traveler interests. Match pace ' +
    '(relaxed/moderate/packed). Put outdoor stuff on better weather days. ' +
    'STRICT RULE: sum(estimated_cost) across all days MUST fit the remaining ' +
    'budget after lodging + travel. Skip expensive add-ons ' +
    '(golf, spa packages, private guides) unless they fit the remaining money. ' +
    'If the budget cannot cover the plan, return realistic estimates above the limit. ' +
    'Respect safety concerns (avoid flooded zones, protest areas, landslide roads). ' +
    'estimated_cost = food + activities for that day for the whole group. ' +
    'JSON keys: summary, days[{date,theme,city,morning,afternoon,evening,meals[],' +
    'places[],place_refs[],estimated_cost,weather_note}]. ' +
    'city is the city or town for that day. places is 2–5 named sights or ' +
    'neighborhoods visited that day (proper nouns only, no full sentences). ' +
    'CATALOG RULE: when a CATALOG block is given, build days mainly from those ' +
    'places — copy their names exactly into places[] and put their refs ' +
    '(e.g. "P3") in place_refs[]. Only add a place that is not in the catalog ' +
    'when the catalog lacks something essential; such names go in places[] ' +
    'but never in place_refs[]. Never invent refs.';

  protected schemaFor(memory: TripMemory) {
    // Saved trips can predate schedule validation. The editor preserves their dates.
    return memory.scratch.edit_instruction ? this.outputSchema : itineraryScheduleSchema(memory.request);
  }

  buildUserPrompt(memory: TripMemory): string {
    const r = memory.request;
    const nights = tripNights(memory);
    const revise = memory.scratch.budget_revise as
      | { total?: number; over_by?: number }
      | undefined;
    let extra = '';
    if (revise) {
      extra =
        `\nREVISION REQUIRED: cut daily spend. Previous total ` +
        `${revise.total} was over by ${revise.over_by} ` +
        `${r.budget.currency}. Prefer free/cheap sights, local food. ` +
        'Sum of daily estimated_cost must fit the remaining pool.\n';
    }
    const edit = memory.scratch.edit_instruction as string | undefined;
    if (edit) {
      extra +=
        `\nUSER EDIT REQUEST (rework the existing plan, keep the same dates ` +
        `and day count): ${edit}\n`;
    }
    return (
      `Build itinerary for ${r.destination} (${r.start_date} → ${r.end_date}).\n` +
      (edit ? '' : 'Return one day per calendar date, including both endpoints, in chronological order using YYYY-MM-DD.\n') +
      `${envelopeHint(r.budget.amount, r.budget.currency, nights, r.travelers, r.preferences.constraints?.allocation)}\n` +
      `${remainingDailyHint(memory)}\n` +
      `Pace=${r.preferences.pace}, interests=${r.preferences.interests}\n` +
      (r.preferences.pilgrimage ? "Prioritise Sri Harmandir Sahib (Golden Temple) in Amritsar. Allow time for footwear deposit, queues and rest breaks, respecting mobility constraints. Do not infer ritual rules, opening hours or auspicious dates.\n" : "") +
      (r.preferences.constraints?.festivals?.length
        ? `Accepted festival constraints: ${JSON.stringify(r.preferences.constraints.festivals)}. Respect each traveller choice (include_celebration, avoid_affected_areas, keep_current_plan) without breaking budget or travel feasibility. Never infer monument closures from a celebration unless explicitly confirmed in accessSummary.\n`
        : '') +
      (r.preferences.constraints ? `Traveller constraints: ${JSON.stringify(r.preferences.constraints)}. Treat as preferences only. Respect arrival and departure in destination local time, leave transfer time, omit unavailable slots and prioritise must-visit stops. Flag any unmet needs in the summary.\n` : '') +
      `${extra}` +
      `${this.catalogBlock(memory)}` +
      `Context:\n${this.contextJson(memory)}`
    );
  }

  private catalogBlock(memory: TripMemory): string {
    if (!memory.catalog.length) return '';
    return (
      `CATALOG (real Aaroh places for this trip — ref | name | category | city | brief):\n` +
      `${catalogPromptLines(memory.catalog)}\n`
    );
  }

  writeToMemory(memory: TripMemory, result: ItineraryPlan): void {
    memory.itinerary = groundItinerary(result, memory.catalog);
  }
}
