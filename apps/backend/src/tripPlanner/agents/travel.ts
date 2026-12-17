import { BaseAgent } from './base';
import { envelopeHint, tripNights } from '../budgetMath';
import type { TripMemory } from '../memory';
import type { TravelPlan } from '../types';
import { travelPlanSchema } from '../types';

export class TripTransportUnmetError extends Error {}

export class TravelAgent extends BaseAgent<TravelPlan> {
  readonly name = 'travel';
  readonly outputSchema = travelPlanSchema.refine(
    ({ to_destination }) => to_destination.every(
      leg => Number.isFinite(leg.estimated_cost) && leg.estimated_cost >= 0
    ),
    'Travel estimates must be finite and nonnegative.'
  );
  readonly systemPrompt =
    'You are a travel logistics specialist. Suggest how to reach the ' +
    'destination and move around locally. Costs are planning estimates ' +
    "in the user's currency — not live ticket prices. " +
    'STRICT RULE: the cheapest to_destination option MUST fit the travel ' +
    'envelope of the total budget. ' +
    'If no realistic option fits, report realistic estimates above the envelope. ' +
    'Use an affordable option within the requested mode when the budget is tight. ' +
    'List alternatives in to_destination but do NOT assume the traveler buys all of them. ' +
    'JSON keys: summary, to_destination[{mode,from,to,duration_hours,estimated_cost,notes}], ' +
    'local_transport (array of plain strings), tips (array of plain strings). ' +
    "Use 'from' and 'to' for place names. Do NOT nest objects inside local_transport or tips.";

  protected schemaFor(memory: TripMemory) {
    const mode = memory.request.preferences.transport_mode;
    if (mode === 'any' || mode === 'mixed') return this.outputSchema;

    return this.outputSchema.refine(
      ({ to_destination }) => to_destination.every(leg => leg.mode.trim().toLowerCase() === mode),
      { path: ['to_destination'], message: `Every intercity option must use mode "${mode}".` }
    );
  }

  buildUserPrompt(memory: TripMemory): string {
    const r = memory.request;
    const origin = r.origin || "traveler's home city (unspecified)";
    const nights = tripNights(memory);
    const revise = memory.scratch.budget_revise as
      | { over_by?: number }
      | undefined;
    let extra = '';
    if (revise) {
      extra =
        `\nREVISION REQUIRED: previous plan over by ${revise.over_by} ` +
        `${r.budget.currency}. Find cheaper options within the requested mode.\n`;
    }
    const mode = r.preferences.transport_mode;
    const modeInstruction = mode === 'any' || mode === 'mixed'
      ? `Preferred mode: ${mode}.\n`
      : `Use exactly "${mode}" as the mode field for every intercity option. If no route is available in that mode, explain this and return no intercity options.\n`;
    return (
      `Origin: ${origin}\nDestination: ${r.destination}\n` +
      `Dates: ${r.start_date} → ${r.end_date}\n` +
      `${envelopeHint(r.budget.amount, r.budget.currency, nights, r.travelers, r.preferences.constraints?.allocation)}\n` +
      modeInstruction +
      `${extra}` +
      `Context:\n${this.contextJson(memory)}`
    );
  }

  writeToMemory(memory: TripMemory, result: TravelPlan): void {
    const { origin, destination, preferences } = memory.request;
    const mode = preferences.transport_mode;
    if (
      mode !== 'any' && mode !== 'mixed' && origin?.trim() &&
      origin.trim().toLowerCase() !== destination.trim().toLowerCase() &&
      !result.to_destination.length
    ) {
      throw new TripTransportUnmetError(
        `The planner could not find a ${mode} option for this trip. Try a different travel mode or departure city.`
      );
    }
    memory.travel = result;
  }
}
