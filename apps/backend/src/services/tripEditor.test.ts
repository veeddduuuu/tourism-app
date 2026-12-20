import '../test/env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import type { ZodType } from 'zod';
import type { CatalogPlace } from './catalogMatch';
import { editTrip as proposeTrip, decideTripEdit, TripEditConflict, TripEditRejected, type TripEditorDeps } from './tripEditor';
import { canAccessTrip, type AiTripRow } from './tripStore';
import { groundItinerary } from '../tripPlanner/grounding';
import type { TripPlannerLlm } from '../tripPlanner/llm';
import { itineraryPlanSchema } from '../tripPlanner/types';

// Spec 04 acceptance checks (the source spec left these blank; see
// docs/CONTENT_AI_SPEC_COVERAGE.md): patch applies and persists, bad model
// output and bad patches are rejected without touching the trip, unaffected
// days and metadata survive, impossible requests are refused, owner-only access.

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';

const place = (ref: string, name: string, category: string): CatalogPlace => ({
  ref,
  id: `id-${ref}`,
  name,
  category,
  city: 'Jaipur',
  cityId: 'c1',
  brief: '',
  lat: 26.9,
  lng: 75.8,
  rating: 4.4,
});

const catalog = [
  place('P1', 'Amber Fort', 'fort'),
  place('P2', 'Hawa Mahal', 'heritage'),
  place('P3', 'Albert Hall Museum', 'museum'),
  place('P4', 'Birla Mandir', 'temple'),
];

function savedTrip(): AiTripRow {
  const itinerary = groundItinerary(
    itineraryPlanSchema.parse({
      summary: '3 days in Jaipur',
      days: [
        {
          date: '2026-11-02',
          theme: 'Forts',
          city: 'Jaipur',
          morning: 'Amber Fort',
          afternoon: 'Hawa Mahal',
          evening: 'Chokhi Dhani dinner',
          places: ['Amber Fort', 'Hawa Mahal'],
          estimated_cost: 6000,
        },
        {
          date: '2026-11-03',
          theme: 'Packed city tour',
          city: 'Jaipur',
          morning: 'City Palace and Jantar Mantar',
          afternoon: 'Albert Hall Museum',
          evening: 'Nahargarh sunset',
          places: ['City Palace', 'Jantar Mantar', 'Albert Hall Museum', 'Nahargarh Fort'],
          estimated_cost: 5000,
        },
        {
          date: '2026-11-04',
          theme: 'Markets',
          city: 'Jaipur',
          morning: 'Bapu Bazaar',
          afternoon: 'Birla Mandir',
          evening: 'Rooftop dinner',
          places: ['Bapu Bazaar', 'Birla Mandir'],
          estimated_cost: 4500,
        },
      ],
    }),
    catalog
  );
  return {
    id: TRIP_ID,
    userId: OWNER,
    budget: 40000,
    duration: 3,
    preferences: {
      destination: 'Jaipur',
      start_date: '2026-11-02',
      end_date: '2026-11-04',
      budget: { amount: 40000, currency: 'INR' },
      travelers: 2,
    },
    generatedItinerary: {
      trip_id: 'plan-123',
      destination: 'Jaipur',
      start_date: '2026-11-02',
      end_date: '2026-11-04',
      summary: '3 days in Jaipur',
      itinerary,
      budget: {
        travel: 0,
        lodging: 0,
        food: 7750,
        activities: 7750,
        misc: 0,
        total: 15500,
        currency: 'INR',
        within_budget: true,
        variance: -24500,
        suggestions: [],
      },
      hotels: { recommendations: [] },
      meta: { model: 'test', agents: ['itinerary'], generated_at: '2026-10-13T00:00:00Z' },
    },
    createdAt: new Date('2026-10-13T00:00:00Z'),
    packingList: { items: ['umbrella'] },
    packingListHash: 'abc',
    packingListGeneratedAt: new Date('2026-10-13T00:00:00Z'),
    chatHistory: null,
  };
}

/** In-memory ai_trips with the same compare-and-set rule as the real UPDATE. */
function memoryStore(row: AiTripRow) {
  const rows = new Map<string, AiTripRow>([[row.id, structuredClone(row)]]);
  let writes = 0;
  const saveTrip: TripEditorDeps['saveTrip'] = async (id, expected, set) => {
    const current = rows.get(id);
    if (!current || !isDeepStrictEqual(current.generatedItinerary, expected)) return false;
    rows.set(id, structuredClone({ ...current, ...set }) as AiTripRow);
    writes += 1;
    return true;
  };
  return {
    saveTrip,
    reload: () => structuredClone(rows.get(row.id)!),
    writes: () => writes,
  };
}

/** Model stub that validates like the real wrapper (schema.parse → ZodError). */
function fakeLlm(...outputs: unknown[]): TripPlannerLlm {
  let i = 0;
  return {
    completeJson: async <T>({ schema }: { schema: ZodType<T> }) =>
      schema.parse(outputs[Math.min(i++, outputs.length - 1)]),
  } as unknown as TripPlannerLlm;
}

function deps(store: ReturnType<typeof memoryStore>, llm: TripPlannerLlm): Partial<TripEditorDeps> {
  return {
    llm,
    saveTrip: store.saveTrip,
    loadCatalog: async (memory) => {
      memory.catalog = catalog;
      memory.catalogScope = ['Jaipur'];
      memory.groundingEnabled = true;
    },
  };
}

type Plan = {
  trip_id: string;
  start_date: string;
  end_date: string;
  itinerary: { days: Array<{ date: string; afternoon: string; places: string[]; stops: unknown[] }> };
  hotels: unknown;
  meta: { edit_count?: number; model?: string; grounding?: { catalog_stops: number } };
};

const lighterDay2 = {
  status: 'applied',
  reply: 'Day 2 is lighter now.',
  days: [
    {
      day_index: 1,
      afternoon: 'Albert Hall Museum, then rest at the hotel',
      evening: 'Early dinner',
      places: ['Albert Hall Museum'],
      estimated_cost: 3000,
    },
  ],
};

// Legacy edit validations also verify an explicit approval before mutation.
async function editTrip(row: AiTripRow, message: string, dependencies: Partial<TripEditorDeps>) {
  const result = await proposeTrip(row, message, dependencies);
  if (result.status === 'proposed') {
    const expected = { ...row.generatedItinerary as object, edit_proposal: {id:result.proposal_id,next:result.plan,changed:result.changed_days} };
    await decideTripEdit({...row,generatedItinerary:expected}, 'apply', result.proposal_id, dependencies);
    return {...result,status:'applied' as const};
  }
  return result;
}

test('valid patch: changes only the target day and persists it', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  const llm = fakeLlm(lighterDay2);
  const complete = llm.completeJson;
  llm.completeJson = (options) => {
    assert.match(options.user, /"day_number":2,"day_index":1/);
    assert.match(options.system, /For Day 1 use day_index 0, for Day 2 use day_index 1/);
    return complete(options);
  };
  const result = await editTrip(row, 'make day 2 lighter', deps(store, llm));

  assert.equal(result.status, 'applied');
  assert.equal(result.mode, 'patch');
  assert.deepEqual(result.changed_days, [1]);
  assert.equal(result.before[0].day.places.length, 4);
  assert.deepEqual(result.after[0].day.places, ['Albert Hall Museum']);
  assert.equal(store.writes(), 2);

  // Persistence after reload: the stored row carries the edit and the chat turn.
  const reloaded = store.reload();
  const plan = reloaded.generatedItinerary as Plan;
  assert.deepEqual(plan.itinerary.days[1].places, ['Albert Hall Museum']);
  assert.equal(plan.itinerary.days[1].afternoon, 'Albert Hall Museum, then rest at the hotel');
  const chat = reloaded.chatHistory as Array<{ role: string; content: string }>;
  assert.deepEqual(chat.map((m) => m.role), ['user', 'assistant']);
  assert.equal(chat[0].content, 'make day 2 lighter');
  // The packing list was built for the old itinerary.
  assert.equal(reloaded.packingList, null);
});

test('unaffected days and trip metadata are preserved', async () => {
  const row = savedTrip();
  const before = structuredClone(row.generatedItinerary) as Plan;
  const store = memoryStore(row);
  await editTrip(row, 'make day 2 lighter', deps(store, fakeLlm(lighterDay2)));
  const after = store.reload().generatedItinerary as Plan;

  assert.deepEqual(after.itinerary.days[0], before.itinerary.days[0]);
  assert.deepEqual(after.itinerary.days[2], before.itinerary.days[2]);
  assert.deepEqual(
    after.itinerary.days.map((d) => d.date),
    ['2026-11-02', '2026-11-03', '2026-11-04']
  );
  assert.equal(after.trip_id, 'plan-123');
  assert.equal(after.start_date, before.start_date);
  assert.equal(after.end_date, before.end_date);
  assert.deepEqual(after.hotels, before.hotels);
  assert.equal(after.meta.model, 'test');
  assert.equal(after.meta.edit_count, 1);
  // Kept catalog stops still resolve to catalog places after the edit.
  assert.ok((after.meta.grounding?.catalog_stops ?? 0) > 0);
});

test('a second edit on the reloaded trip builds on the first', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  await editTrip(row, 'make day 2 lighter', deps(store, fakeLlm(lighterDay2)));

  const swapTemple = {
    status: 'applied',
    reply: 'Swapped in Birla Mandir.',
    days: [{ day_index: 0, afternoon: 'Birla Mandir', places: ['Amber Fort', 'Birla Mandir'] }],
  };
  const result = await editTrip(store.reload(), 'more temples on day 1', deps(store, fakeLlm(swapTemple)));
  assert.equal(result.status, 'applied');

  const plan = store.reload().generatedItinerary as Plan;
  assert.deepEqual(plan.itinerary.days[0].places, ['Amber Fort', 'Birla Mandir']);
  assert.deepEqual(plan.itinerary.days[1].places, ['Albert Hall Museum']);
  assert.equal(plan.meta.edit_count, 2);
  assert.equal((store.reload().chatHistory as unknown[]).length, 4);
});

test('schema rejection: unusable model output never touches the trip', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  await assert.rejects(
    editTrip(row, 'make day 2 lighter', deps(store, fakeLlm({ status: 'done', days: 'all of them' }))),
    TripEditRejected
  );
  assert.equal(store.writes(), 0);
  assert.deepEqual(store.reload(), structuredClone(row));
});

test('invalid patch (day out of range, negative cost) is rejected before applying', async () => {
  for (const days of [
    [{ day_index: 7, morning: 'Somewhere' }],
    [{ day_index: 0, estimated_cost: -500 }],
  ]) {
    const row = savedTrip();
    const store = memoryStore(row);
    await assert.rejects(
      editTrip(row, 'edit', deps(store, fakeLlm({ status: 'applied', reply: 'ok', days }))),
      TripEditRejected
    );
    assert.equal(store.writes(), 0);
  }
});

test('impossible request is refused; itinerary unchanged, chat turn kept', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  const result = await editTrip(
    row,
    'make the trip -2 days long',
    deps(store, fakeLlm({ status: 'refuse', reply: "A trip can't be shorter than zero days." }))
  );
  assert.equal(result.status, 'refuse');
  assert.deepEqual(result.changed_days, []);
  const reloaded = store.reload();
  assert.deepEqual(reloaded.generatedItinerary, row.generatedItinerary);
  assert.equal((reloaded.chatHistory as unknown[]).length, 2);
});

test('an edit that would break the budget cap asks instead of applying', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  const result = await editTrip(
    row,
    'upgrade day 1 to a palace dinner',
    deps(
      store,
      fakeLlm({
        status: 'applied',
        reply: 'Upgraded.',
        days: [{ day_index: 0, evening: 'Royal dinner at Rambagh Palace', estimated_cost: 90000 }],
      })
    )
  );
  assert.equal(result.status, 'clarify');
  assert.match(result.reply, /over your/);
  assert.deepEqual(store.reload().generatedItinerary, row.generatedItinerary);
});

test('concurrent write: the edit is dropped with a conflict', async () => {
  const row = savedTrip();
  await assert.rejects(
    editTrip(row, 'make day 2 lighter', {
      ...deps(memoryStore(row), fakeLlm(lighterDay2)),
      saveTrip: async () => false,
    }),
    TripEditConflict
  );
});

test('access control: only the owner may load an owned trip', () => {
  assert.equal(canAccessTrip({ userId: OWNER }, OWNER), true);
  assert.equal(canAccessTrip({ userId: OWNER }, '33333333-3333-4333-8333-333333333333'), false);
  assert.equal(canAccessTrip({ userId: OWNER }, null), false);
  // Owner-only is the secure default: ownerless rows are not reachable by id.
  assert.equal(canAccessTrip({ userId: null }, null), false);
  assert.equal(canAccessTrip({ userId: null }, OWNER), false);
});

test('proposal → inspect → apply → undo → reload, with no early itinerary mutation', async () => {
  const row = savedTrip(), store = memoryStore(row);
  const before = structuredClone(row.generatedItinerary) as Plan;
  const proposal = await proposeTrip(row, 'make day two cheaper', deps(store, fakeLlm(lighterDay2)));
  assert.equal(proposal.status, 'proposed');
  assert.deepEqual((store.reload().generatedItinerary as Plan).itinerary, before.itinerary);
  assert.deepEqual(store.reload().packingList, row.packingList);
  assert.equal(proposal.before[0].day.estimated_cost,5000);
  assert.equal(proposal.after[0].day.estimated_cost,3000);
  await assert.rejects(decideTripEdit(store.reload(),'apply','stale',deps(store,fakeLlm(lighterDay2))),TripEditConflict);
  await decideTripEdit(store.reload(),'apply',proposal.proposal_id,deps(store,fakeLlm(lighterDay2)));
  assert.deepEqual((store.reload().generatedItinerary as Plan).itinerary.days[1].places,['Albert Hall Museum']);
  await decideTripEdit(store.reload(),'undo',undefined,deps(store,fakeLlm(lighterDay2)));
  assert.deepEqual((store.reload().generatedItinerary as Plan).itinerary,before.itinerary);
  assert.equal((store.reload().generatedItinerary as Plan).budget.total,before.budget.total);
});
test('rejecting a persisted proposal leaves itinerary unchanged', async () => {
  const row=savedTrip(),store=memoryStore(row);
  const proposal=await proposeTrip(row,'less walking',deps(store,fakeLlm(lighterDay2)));
  await decideTripEdit(store.reload(),'reject',proposal.proposal_id,deps(store,fakeLlm(lighterDay2)));
  assert.deepEqual(store.reload().generatedItinerary,row.generatedItinerary);
});
test('a model cannot remove a locked stop', async () => {
  const row=savedTrip();
  const plan=row.generatedItinerary as Plan;
  plan.itinerary.days[1].stops[0].locked=true;
  const store=memoryStore(row);
  await assert.rejects(proposeTrip(row,'less walking',deps(store,fakeLlm(lighterDay2))),/locked stop/);
  assert.equal(store.writes(),0);
});

test('Apply refuses a proposal with overlapping explicit visit times', async () => {
  const row=savedTrip(),store=memoryStore(row);
  const proposal=await proposeTrip(row,'move visits',deps(store,fakeLlm({status:'applied',reply:'Proposed schedule',days:[{day_index:0,morning:'09:00–11:00 Amber Fort',afternoon:'10:00–12:00 Hawa Mahal'}]})));
  assert.equal(proposal.status,'proposed');
  await assert.rejects(decideTripEdit(store.reload(),'apply',proposal.proposal_id,deps(store,fakeLlm(lighterDay2))),/contradictions/);
  assert.deepEqual((store.reload().generatedItinerary as Plan).itinerary,(row.generatedItinerary as Plan).itinerary);
});

test('a regenerated itinerary over budget keeps the original estimates and asks for a revision', async () => {
  const row = savedTrip();
  const store = memoryStore(row);
  const original = row.generatedItinerary as Plan;
  const days = original.itinerary.days.map(day => ({ ...day, estimated_cost: 50000 }));
  const llm = fakeLlm(
    { status: 'needs_regen', reply: 'Rebuild the route.', regen_instruction: 'Change every day.' },
    { summary: 'New route', days }
  );
  const result = await proposeTrip(row, 'Change every day.', deps(store, llm));
  assert.equal(result.status, 'clarify');
  assert.match(result.reply, /over your/);
  assert.deepEqual(store.reload().generatedItinerary, original);
});

import './festivalProposal.test';
