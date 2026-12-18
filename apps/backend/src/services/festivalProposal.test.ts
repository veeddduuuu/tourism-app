import '../test/env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import {
  applyFestivalProposal,
  computeTripRevision,
  FestivalProposalError,
  previewFestivalProposal,
  undoFestivalProposal,
  type CalendarProposal,
} from './festivalProposal';
import {
  applySavedFestivalProposal,
  undoSavedFestivalProposal,
  type TripEditorDeps,
} from './tripEditor';
import type { AiTripRow } from './tripStore';
import { tripPlanRequestSchema } from '../tripPlanner/types';
import { ItineraryAgent } from '../tripPlanner/agents/itinerary';
import { TripMemory } from '../tripPlanner/memory';

function samplePlan(): Record<string, unknown> {
  return {
    trip_id: 'plan-jaipur-1',
    destination: 'Jaipur',
    start_date: '2026-11-02',
    end_date: '2026-11-04',
    summary: '3 days in Jaipur',
    request: {
      destination: 'Jaipur',
      start_date: '2026-11-02',
      end_date: '2026-11-04',
      budget: { amount: 40000, currency: 'INR' },
      travelers: 2,
      preferences: { pace: 'moderate', interests: ['heritage', 'food'] },
    },
    itinerary: {
      summary: '3 days in Jaipur',
      days: [
        {
          date: '2026-11-02',
          theme: 'Forts',
          city: 'Jaipur',
          morning: 'Amber Fort',
          afternoon: 'Hawa Mahal',
          evening: 'Bapu Bazaar',
          meals: ['Dal Baati Churma'],
          places: ['Amber Fort', 'Hawa Mahal', 'Bapu Bazaar'],
          stops: [
            { name: 'Amber Fort', place_id: 'place-amber', from_catalog: true, category: 'fort', lat: 26.9855, lng: 75.8513 },
            { name: 'Hawa Mahal', place_id: 'place-hawa', from_catalog: true, category: 'heritage', lat: 26.9239, lng: 75.8267 },
            { name: 'Bapu Bazaar', place_id: 'place-bapu', from_catalog: true, category: 'market', lat: 26.918, lng: 75.824 },
          ],
          estimated_cost: 6000,
          weather_note: 'Clear afternoon',
        },
        {
          date: '2026-11-03',
          theme: 'Palaces',
          city: 'Jaipur',
          morning: 'City Palace',
          afternoon: 'Albert Hall Museum',
          evening: 'Nahargarh sunset',
          meals: ['Pyaz Kachori'],
          places: ['City Palace', 'Albert Hall Museum'],
          stops: [
            { name: 'City Palace', place_id: 'place-city', from_catalog: true, category: 'palace', lat: 26.9258, lng: 75.8237 },
            { name: 'Albert Hall Museum', place_id: 'place-albert', from_catalog: true, category: 'museum', lat: 26.9116, lng: 75.8195 },
          ],
          estimated_cost: 5000,
          weather_note: '',
        },
      ],
    },
    budget: {
      travel: 4000,
      lodging: 6000,
      food: 5500,
      activities: 5500,
      misc: 0,
      total: 21000,
      currency: 'INR',
      within_budget: true,
      variance: -19000,
      suggestions: [],
    },
    meta: { model: 'test', agents: ['itinerary'], generated_at: '2026-10-15T00:00:00Z' },
  };
}

function makeProposal(plan: Record<string, unknown>, overrides: Partial<CalendarProposal> = {}): CalendarProposal {
  return {
    proposalId: 'prop-diwali-1',
    eventId: 'fest-diwali',
    eventName: 'Diwali Lamp Walk',
    occurrence: {
      verified: true,
      startDate: '2026-11-02',
      endDate: '2026-11-02',
      label: 'Confirmed city schedule',
      uncertain: false,
    },
    source: {
      label: 'Rajasthan Tourism Calendar',
      url: 'https://www.tourism.rajasthan.gov.in/',
      freshness: '2026-10-10',
    },
    locality: { city: 'Jaipur', state: 'Rajasthan', scope: 'city' },
    start: '2026-11-02',
    end: '2026-11-02',
    affectedStopIds: ['place-bapu'],
    accessEvidence: {
      status: 'confirmed',
      summary: 'Bapu Bazaar pedestrian-only after 16:00 for festival lighting.',
    },
    choice: 'include_celebration',
    tripRevision: computeTripRevision(plan),
    alternatives: [],
    ...overrides,
  };
}

function makeRow(plan: Record<string, unknown>): AiTripRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    budget: 40000,
    duration: 2,
    preferences: plan.request,
    generatedItinerary: structuredClone(plan),
    createdAt: new Date('2026-10-15T00:00:00Z'),
    packingList: { items: [{ id: '1', name: 'ID' }] },
    packingListHash: 'old-hash',
    packingListGeneratedAt: new Date('2026-10-15T00:00:00Z'),
    chatHistory: null,
  };
}

function memoryStore(row: AiTripRow) {
  const rows = new Map<string, AiTripRow>([[row.id, structuredClone(row)]]);
  const saveTrip: TripEditorDeps['saveTrip'] = async (id, expected, set) => {
    const current = rows.get(id);
    if (!current || !isDeepStrictEqual(current.generatedItinerary, expected)) return false;
    rows.set(id, structuredClone({ ...current, ...set }) as AiTripRow);
    return true;
  };
  return { saveTrip, reload: () => structuredClone(rows.get(row.id)!) };
}

test('festival proposal applies once, rejects duplicate acceptance, and supports undo', () => {
  const plan = samplePlan();
  const proposal = makeProposal(plan, { choice: 'include_celebration' });

  const preview = previewFestivalProposal(plan, proposal);
  assert.equal(preview.canApply, true);
  assert.deepEqual(preview.overlappingDays, [0]);
  assert.equal(preview.budgetDelta, 0);
  assert.equal(preview.preservesStopOrder, true);

  const { plan: applied } = applyFestivalProposal(plan, proposal);
  const appliedDays = (applied.itinerary as { days: Array<{ weather_note: string; places: string[] }> }).days;
  assert.match(appliedDays[0].weather_note, /Diwali Lamp Walk/);
  assert.deepEqual(appliedDays[0].places, ['Amber Fort', 'Hawa Mahal', 'Bapu Bazaar']);

  // Duplicate acceptance with same proposalId OR same event/date window is rejected even with fresh revision.
  const freshDuplicate = { ...proposal, tripRevision: computeTripRevision(applied) };
  assert.throws(
    () => applyFestivalProposal(applied, freshDuplicate),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'duplicate_proposal' && err.httpStatus === 409,
  );
  const secondIdSameEvent = {
    ...proposal,
    proposalId: 'prop-diwali-2',
    tripRevision: computeTripRevision(applied),
  };
  assert.throws(
    () => applyFestivalProposal(applied, secondIdSameEvent),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'duplicate_proposal',
  );

  // Undo restores exact original itinerary and clears accepted_festivals.
  const restored = undoFestivalProposal(applied, computeTripRevision(applied));
  assert.deepEqual(restored.itinerary, plan.itinerary);
  assert.equal(restored.accepted_festivals, undefined);
  assert.equal(computeTripRevision(restored), computeTripRevision(plan));
});

test('festival proposal detects stale revision and concurrent DB conflict', async () => {
  const plan = samplePlan();
  const staleProposal = makeProposal(plan, { tripRevision: 'rev-0000000000000000' });
  assert.throws(
    () => applyFestivalProposal(plan, staleProposal),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'stale_revision' && err.httpStatus === 409,
  );

  const row = makeRow(plan);
  const validProposal = makeProposal(plan);
  await assert.rejects(
    applySavedFestivalProposal(row, validProposal, { saveTrip: async () => false }),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'stale_revision' && err.httpStatus === 409,
  );

  // Successful saved apply invalidates packingList and saved undo restores the row cleanly.
  const store = memoryStore(row);
  const applied = await applySavedFestivalProposal(row, validProposal, { saveTrip: store.saveTrip });
  assert.equal(store.reload().packingList, null);

  await assert.rejects(
    undoSavedFestivalProposal(store.reload(), 'rev-stale', { saveTrip: store.saveTrip }),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'stale_revision' && err.httpStatus === 409,
  );

  const undone = await undoSavedFestivalProposal(store.reload(), applied.revision, { saveTrip: store.saveTrip });
  assert.equal(undone.revision, computeTripRevision(plan));
  assert.deepEqual((store.reload().generatedItinerary as Record<string, unknown>).itinerary, plan.itinerary);
});

test('avoid_affected_areas respects confirmed access, preserves stop order, protects locked stops, and never infers unconfirmed closures', () => {
  const plan = samplePlan();

  // Unconfirmed access evidence keeps all stops in order and emits explicit warning.
  const unconfirmed = makeProposal(plan, {
    choice: 'avoid_affected_areas',
    accessEvidence: { status: 'unconfirmed', summary: 'Possible crowds in old bazaar.' },
  });
  const unconfirmedApplied = applyFestivalProposal(plan, unconfirmed);
  assert.ok(unconfirmedApplied.preview.warnings.some((w) => /no monument closure is inferred/i.test(w)));
  assert.deepEqual(
    (unconfirmedApplied.plan.itinerary as { days: Array<{ places: string[] }> }).days[0].places,
    ['Amber Fort', 'Hawa Mahal', 'Bapu Bazaar'],
  );

  // Confirmed access evidence removes unlocked affected stop and keeps unaffected stop order + alternative.
  const confirmed = makeProposal(plan, {
    choice: 'avoid_affected_areas',
    alternatives: [{ stopId: 'place-jantar', name: 'Jantar Mantar', reason: 'Less crowded heritage alternative' }],
  });
  const confirmedApplied = applyFestivalProposal(plan, confirmed);
  assert.deepEqual(
    (confirmedApplied.plan.itinerary as { days: Array<{ places: string[] }> }).days[0].places,
    ['Amber Fort', 'Hawa Mahal', 'Jantar Mantar'],
  );
  assert.deepEqual(confirmedApplied.preview.changes[0].removedStops, ['Bapu Bazaar']);
  assert.deepEqual(confirmedApplied.preview.changes[0].addedStops, ['Jantar Mantar']);

  // Locked affected stop cannot be removed automatically.
  const lockedPlan = samplePlan();
  ((lockedPlan.itinerary as { days: Array<{ stops: Array<{ locked?: boolean }> }> }).days[0].stops[2]).locked = true;
  const lockedProposal = makeProposal(lockedPlan, { choice: 'avoid_affected_areas' });
  assert.throws(
    () => applyFestivalProposal(lockedPlan, lockedProposal),
    (err: unknown) => err instanceof FestivalProposalError && err.code === 'locked_stop_conflict' && err.httpStatus === 422,
  );
});

test('trip planner accepts festival constraints during generation and includes them in itinerary prompt', () => {
  const parsed = tripPlanRequestSchema.parse({
    destination: 'Jaipur',
    start_date: '2026-11-02',
    end_date: '2026-11-04',
    budget: { amount: 40000, currency: 'INR' },
    travelers: 2,
    preferences: {
      pace: 'moderate',
      interests: ['heritage'],
      constraints: {
        festivals: [
          {
            eventId: 'fest-diwali',
            eventName: 'Diwali',
            locality: 'Jaipur, Rajasthan',
            start: '2026-11-02',
            end: '2026-11-03',
            choice: 'include_celebration',
            accessSummary: 'Evening bazaar lights; confirm temple hours.',
            verifiedOccurrence: true,
          },
        ],
      },
    },
  });

  const memory = new TripMemory(parsed);
  const agent = new ItineraryAgent({} as never);
  const prompt = agent.buildUserPrompt(memory);
  assert.match(prompt, /Accepted festival constraints/);
  assert.match(prompt, /include_celebration/);
  assert.match(prompt, /Never infer monument closures/);
});
