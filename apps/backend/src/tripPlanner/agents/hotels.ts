import { BaseAgent } from './base';
import { envelopeHint, tripNights } from '../budgetMath';
import type { TripMemory } from '../memory';
import type { HotelsPlan } from '../types';
import { hotelsPlanSchema } from '../types';

export class HotelsAgent extends BaseAgent<HotelsPlan> {
  readonly name = 'hotels';
  readonly outputSchema = hotelsPlanSchema.refine(
    ({ recommendations }) => recommendations.every(
      stay => Number.isFinite(stay.price_per_night) && stay.price_per_night >= 0 &&
        Number.isFinite(stay.total_estimate) && stay.total_estimate >= 0
    ),
    'Lodging estimates must be finite and nonnegative.'
  );
  readonly systemPrompt =
    'You are a lodging specialist. Recommend 2-4 stay options that FIT the ' +
    'strict hard budget cap. At least one option\'s total_estimate MUST fit ' +
    'the lodging envelope so the whole trip stays under budget. ' +
    'If no realistic option fits, report realistic estimates above the envelope. ' +
    'Prefer guesthouses/budget hotels when the cap is tight. ' +
    'total_estimate = price_per_night * nights for ALL travelers if price is ' +
    'per room; be explicit. Estimates only — not live booking. ' +
    'JSON keys: summary, recommendations[{name,area,type,nights,price_per_night,' +
    'total_estimate,why,pros[],cons[]}].';

  async run(memory: TripMemory): Promise<HotelsPlan> {
    if (tripNights(memory) > 0) return super.run(memory);

    const result = { summary: 'No overnight stay is needed for this day trip.', recommendations: [] };
    this.writeToMemory(memory, result);
    memory.markRan(this.name);
    return result;
  }

  protected schemaFor(memory: TripMemory) {
    const nights = tripNights(memory);
    return this.outputSchema.refine(
      ({ recommendations }) => recommendations.length > 0 && recommendations.every(stay => stay.nights === nights),
      { path: ['recommendations'], message: `Provide at least one estimate covering exactly ${nights} nights.` }
    );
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
        `\nREVISION REQUIRED: previous total was ${revise.total} ` +
        `${r.budget.currency}, over by ${revise.over_by}. ` +
        'Pick MUCH cheaper stays. lodging envelope is strict.\n';
    }
    return (
      `Find stays in ${r.destination} (${r.start_date} to ${r.end_date}).\n` +
      `Every recommendation must cover all ${nights} nights and all ${r.travelers} travelers.\n` +
      `${envelopeHint(r.budget.amount, r.budget.currency, nights, r.travelers, r.preferences.constraints?.allocation)}\n` +
      `travelers=${r.travelers}, stay_type=${r.preferences.stay_type}\n` +
      `${extra}` +
      `Request preferences: ${JSON.stringify(r.preferences)}. ` +
      'Use estimated prices only; no live inventory or booking claims.'
    );
  }

  writeToMemory(memory: TripMemory, result: HotelsPlan): void {
    memory.hotels = result;
  }
}
