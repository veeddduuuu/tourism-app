import { BudgetAgent } from './agents/budget';
import { CriticAgent } from './agents/critic';
import { HotelsAgent } from './agents/hotels';
import { ItineraryAgent } from './agents/itinerary';
import { SafetyAgent } from './agents/safety';
import { TravelAgent } from './agents/travel';
import { WeatherAgent } from './agents/weather';
import { groundingStats } from './grounding';
import { getTripPlannerLlm } from './llm';
import { TripMemory } from './memory';
import type { GroundingStats, TripPlanRequest, TripPlanResponse } from './types';
import { resolveCatalogScope, retrieveCatalogPlaces } from '../services/catalog';
import { envNumber } from '../utils/envNumber';

const CATALOG_PLACE_LIMIT = envNumber('TRIP_PLANNER_CATALOG_LIMIT', 24, { min: 1, max: 80 });

export class TripBudgetUnmetError extends Error {}

export function groundingEnabled(): boolean {
  return !/^(0|false|off)$/i.test(process.env.TRIP_PLANNER_GROUNDING ?? '');
}

/**
 * Retrieve destination places into memory for the itinerary agent. A DB
 * failure only disables grounding for this run; it never fails the plan.
 */
export async function loadCatalog(memory: TripMemory): Promise<void> {
  if (!groundingEnabled()) {
    memory.note('catalog', 'grounding disabled (TRIP_PLANNER_GROUNDING)');
    return;
  }
  try {
    const scope = await resolveCatalogScope(memory.request.destination);
    memory.catalog = await retrieveCatalogPlaces(scope, { limit: CATALOG_PLACE_LIMIT });
    memory.catalogScope = scope.cities.map((c) => c.name);
    memory.groundingEnabled = true;
    memory.note(
      'catalog',
      `scope=${scope.matchedBy}:${memory.catalogScope.join('/') || '-'}; ` +
        `places=${memory.catalog.length}`
    );
  } catch (err) {
    memory.note(
      'catalog',
      `retrieval failed, planning ungrounded: ${err instanceof Error ? err.message : err}`
    );
  }
}

/**
 * Pipeline:
 *  0) catalog retrieval (places for the destination) alongside step 1
 *  1) weather + travel + safety + hotels in parallel
 *  2) itinerary → deterministic budget review
 *  3) if over budget → full revise pass
 *  4) if still over → itinerary-only cut pass
 *  5) reject drafts still above the hard cap
 *  6) critic
 *  7) assemble response
 */
export class Orchestrator {
  private weather: WeatherAgent;
  private safety: SafetyAgent;
  private travel: TravelAgent;
  private hotels: HotelsAgent;
  private itinerary: ItineraryAgent;
  private budget: BudgetAgent;
  private critic: CriticAgent;

  constructor(signal?: AbortSignal) {
    const llm = getTripPlannerLlm('planner', signal);
    this.weather = new WeatherAgent(llm);
    this.safety = new SafetyAgent(llm);
    this.travel = new TravelAgent(llm);
    this.hotels = new HotelsAgent(llm);
    this.itinerary = new ItineraryAgent(llm);
    this.budget = new BudgetAgent(llm);
    this.critic = new CriticAgent(llm);
  }

  async plan(request: TripPlanRequest): Promise<TripPlanResponse> {
    const memory = new TripMemory(request);
    memory.note('orchestrator', 'pipeline started');

    await Promise.all([
      this.weather.run(memory),
      this.travel.run(memory),
      this.safety.run(memory),
      this.hotels.run(memory),
      loadCatalog(memory),
    ]);

    await this.itinerary.run(memory);
    await this.budget.run(memory);

    if (memory.budget && !memory.budget.within_budget) {
      const over = memory.budget.variance;
      memory.scratch.budget_revise = {
        total: memory.budget.total,
        over_by: over,
        pass: 'full',
      };
      memory.note('orchestrator', `over budget by ${over}; running full revise pass`);
      await Promise.all([this.travel.run(memory), this.hotels.run(memory)]);
      await this.itinerary.run(memory);
      await this.budget.run(memory);
    }

    if (memory.budget && !memory.budget.within_budget) {
      const over = memory.budget.variance;
      memory.scratch.budget_revise = {
        total: memory.budget.total,
        over_by: over,
        pass: 'itinerary',
      };
      memory.note('orchestrator', `still over by ${over}; itinerary-only cut pass`);
      await this.itinerary.run(memory);
      await this.budget.run(memory);
    }

    if (!memory.budget?.within_budget) {
      throw new TripBudgetUnmetError(
        'The planner could not find a trip within your budget. Try a higher budget, shorter stay, or different travel preferences.'
      );
    }

    await this.critic.run(memory);

    const grounding = groundingStats(
      memory.itinerary,
      memory.catalog,
      memory.catalogScope,
      memory.groundingEnabled
    );
    console.info(
      `[trip-planner] ${memory.trip_id} ${memory.request.destination}: ` +
        `${grounding.catalog_stops}/${grounding.named_stops} stops from catalog ` +
        `(${Math.round(grounding.catalog_ratio * 100)}%, target ${Math.round(grounding.target_ratio * 100)}%` +
        `${grounding.meets_target ? '' : ' MISSED'}; catalog=${grounding.catalog_places}, ` +
        `scope=${grounding.scope.join('/') || '-'})`
    );

    memory.note('orchestrator', 'pipeline finished');
    return this.toResponse(memory, grounding);
  }

  private toResponse(memory: TripMemory, grounding: GroundingStats): TripPlanResponse {
    if (
      !memory.weather ||
      !memory.safety ||
      !memory.travel ||
      !memory.hotels ||
      !memory.itinerary ||
      !memory.budget ||
      !memory.critique
    ) {
      throw new Error('incomplete trip memory after pipeline');
    }

    const summaryBits = [
      memory.weather.summary,
      memory.safety.summary,
      memory.itinerary.summary,
      `AI safety context: ${memory.safety.risk_level}; consult official advisories.`,
      `Budget ok: ${memory.budget.within_budget}.`,
      `Critic score: ${memory.critique.overall_score}/10.`,
    ];

    return {
      request: memory.request,
      trip_id: memory.trip_id,
      destination: memory.request.destination,
      start_date: memory.request.start_date,
      end_date: memory.request.end_date,
      summary: summaryBits.join(' '),
      weather: memory.weather,
      safety: memory.safety,
      travel: memory.travel,
      hotels: memory.hotels,
      itinerary: memory.itinerary,
      budget: memory.budget,
      critique: memory.critique,
      meta: {
        model: getTripPlannerLlm().model,
        agents: memory.agents_run,
        generated_at: new Date().toISOString(),
        grounding,
      },
    };
  }
}

export async function planTrip(request: TripPlanRequest): Promise<TripPlanResponse> {
  if (request.budget.currency.toUpperCase() === 'INR' && request.budget.amount < 5_000) {
    throw new TripBudgetUnmetError('Enter a trip budget of at least ₹5,000.');
  }
  // Leave room for catalog lookups and persistence within the web client's 180s window.
  const orchestrator = new Orchestrator(AbortSignal.timeout(150_000));
  return orchestrator.plan(request);
}
