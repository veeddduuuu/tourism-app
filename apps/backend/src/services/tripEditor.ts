import { randomUUID } from 'node:crypto';
import { dayStops, reviseDay, routeVersion, stopKey, checkItinerary } from '@aaroh/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { aiTrips, places } from '../db/schema';
import { catalogPromptLines } from './catalogMatch';
import {
  applyPatch,
  tripEditPatchSchema,
  validatePatch,
  type TripEditPatch,
} from './tripEditPatch';
import {
  applyFestivalProposal,
  computeTripRevision,
  FestivalProposalError,
  undoFestivalProposal,
  type AcceptedFestivalRecord,
  type FestivalProposalPreview,
} from './festivalProposal';
import type { AiTripRow } from './tripStore';
import { ItineraryAgent } from '../tripPlanner/agents/itinerary';
import { reconcileBudget } from '../tripPlanner/budgetMath';
import { groundingStats } from '../tripPlanner/grounding';
import { getTripPlannerLlm, type TripPlannerLlm } from '../tripPlanner/llm';
import { TripMemory } from '../tripPlanner/memory';
import { loadCatalog } from '../tripPlanner/orchestrator';
import {
  budgetBreakdownSchema,
  hotelsPlanSchema,
  itineraryPlanSchema,
  safetyReportSchema,
  travelPlanSchema,
  tripPlanRequestSchema,
  weatherReportSchema,
  type ItineraryDay,
  type ItineraryPlan,
  type TripPlanRequest,
} from '../tripPlanner/types';

/** Conversational trip editor (Spec 04). See docs/AI_SPECS_01-04_IMPLEMENTATION.md. */

export class TripEditRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TripEditRejected';
  }
}

export class TripEditConflict extends Error {
  constructor() {
    super('Trip was changed by another request; reload and try again.');
    this.name = 'TripEditConflict';
  }
}

export interface TripChatEntry {
  role: 'user' | 'assistant';
  content: string;
  at: string;
  status?: TripEditResult['status'];
  mode?: TripEditResult['mode'];
  changed_days?: number[];
}

export interface TripEditResult {
  trip_id: string;
  status: 'proposed' | 'applied' | 'clarify' | 'refuse';
  proposal_id?: string;
  mode: 'patch' | 'itinerary_regen' | 'none';
  reply: string;
  changed_days: number[];
  before: Array<{ index: number; day: ItineraryDay }>;
  after: Array<{ index: number; day: ItineraryDay }>;
  plan: Record<string, unknown>;
  messages: TripChatEntry[];
}

type TripRowUpdate = Partial<typeof aiTrips.$inferInsert>;

/** Seams for the DB and the model, so the edit flow can be tested without either. */
export interface TripEditorDeps {
  llm: TripPlannerLlm;
  loadCatalog: (memory: TripMemory) => Promise<void>;
  /**
   * Write `set` only if the row still holds `expected` as its itinerary.
   * Returns false when another request changed the trip first.
   */
  saveTrip: (id: string, expected: Record<string, unknown>, set: TripRowUpdate) => Promise<boolean>;
}

async function saveTripGuarded(
  id: string,
  expected: Record<string, unknown>,
  set: TripRowUpdate
): Promise<boolean> {
  const updated = await db
    .update(aiTrips)
    .set(set)
    .where(
      and(
        eq(aiTrips.id, id),
        sql`${aiTrips.generatedItinerary} = ${JSON.stringify(expected)}::jsonb`
      )
    )
    .returning({ id: aiTrips.id });
  return updated.length > 0;
}

const CHAT_HISTORY_LIMIT = 20;
const PROMPT_HISTORY_TURNS = 6;
const REGEN_ENABLED = !/^(0|false|off)$/i.test(process.env.TRIP_EDITOR_REGEN ?? '');

const savedPlanSchema = z
  .object({
    trip_id: z.string(),
    destination: z.string(),
    start_date: z.string(),
    end_date: z.string(),
    itinerary: itineraryPlanSchema,
    budget: budgetBreakdownSchema,
  })
  .passthrough();

const EDITOR_SYSTEM =
  'You edit an existing Aaroh India trip itinerary from a chat message. You get ' +
  'trip metadata, the CURRENT DAYS (0-based day_index), recent chat, and ' +
  'optionally a CATALOG of real places. Return a JSON patch, not a new trip.\n' +
  'Rules:\n' +
  '- Travelers refer to day_number starting at 1. In the patch, copy the corresponding ' +
  'day_index from CURRENT DAYS. For Day 1 use day_index 0, for Day 2 use day_index 1.\n' +
  '- Only include days you change, by day_index. For each changed day include ' +
  'only the fields you change, with full replacement text for those fields.\n' +
  '- Use exactly one of these status values: "applied", "clarify", "refuse", "needs_regen". ' +
  'Use "applied" for a concrete patch Aaroh can present for review.\n' +
  '- Never change dates, destination, the number of days, or the budget cap. ' +
  'If asked to, use status "clarify" and say they need to plan a new trip.\n' +
  '- Pace: "lighter"/"relaxed" = fewer stops and shorter slots; "packed" = more.\n' +
  '- Cost: lower estimated_cost realistically (whole group, trip currency, never ' +
  'negative) and name the cheaper option in the slot text.\n' +
  '- Removing a stop: drop it from places and rewrite the slot that mentioned it.\n' +
  '- Adding places: prefer CATALOG names, copied exactly.\n' +
  '- reorder (optional): old day indexes in the new order, each index exactly ' +
  'once. Dates stay in calendar order; day content moves.\n' +
  '- Impossible or unsafe requests (negative days, unsafe areas, illegal): ' +
  'status "refuse" with a short reason. Ambiguous: status "clarify" with one ' +
  'question. If the change needs most days reworked (e.g. "make it a food ' +
  'trip"), status "needs_regen" with regen_instruction.\n' +
  '- reply: one or two friendly sentences telling the user what changed.\n' +
  'JSON keys: status, reply, days[{day_index, theme?, city?, morning?, ' +
  'afternoon?, evening?, meals?, places?, estimated_cost?, weather_note?}], ' +
  'reorder?, budget_note?, regen_instruction?. Example JSON for a small success: ' +
  '{"status":"applied","reply":"I shortened your first morning.","days":[{"day_index":0,"morning":"Visit Amber Fort, then take a break."}]}';

function requestFromTrip(
  row: AiTripRow,
  plan: z.infer<typeof savedPlanSchema>
): TripPlanRequest {
  const saved = tripPlanRequestSchema.safeParse(row.preferences);
  if (saved.success) return saved.data;
  const fallback = tripPlanRequestSchema.safeParse({
    destination: plan.destination,
    start_date: plan.start_date,
    end_date: plan.end_date,
    budget: {
      amount: Math.max(row.budget ?? 0, plan.budget.total, 1),
      currency: plan.budget.currency || 'INR',
    },
  });
  if (!fallback.success) throw new TripEditRejected('Saved trip is missing dates or budget.');
  return fallback.data;
}

function buildEditorPrompt(
  request: TripPlanRequest,
  itinerary: ItineraryPlan,
  totals: { total: number },
  memory: TripMemory,
  history: TripChatEntry[],
  message: string,
  acceptedFestivals: AcceptedFestivalRecord[] = [],
): string {
  const days = itinerary.days.map((d, i) => ({
    day_number: i + 1,
    day_index: i,
    date: d.date,
    theme: d.theme,
    city: d.city,
    morning: d.morning,
    afternoon: d.afternoon,
    evening: d.evening,
    meals: d.meals,
    places: d.places,
    estimated_cost: d.estimated_cost,
  }));
  const chat = history
    .slice(-PROMPT_HISTORY_TURNS)
    .map((t) => `${t.role}: ${t.content}`)
    .join('\n');
  return (
    `TRIP: ${request.destination}, ${request.start_date} → ${request.end_date} ` +
    `(${days.length} days), ${request.travelers} traveler(s). ` +
    `Budget cap ${request.budget.amount} ${request.budget.currency}; ` +
    `current total ${totals.total}. Pace ${request.preferences.pace}; ` +
    `interests ${request.preferences.interests.join(', ') || '-'}.\n` +
    (acceptedFestivals.length
      ? `ACCEPTED FESTIVAL CONSTRAINTS (preserve traveller choices and never infer unconfirmed closures): ${JSON.stringify(
          acceptedFestivals.map((f) => ({
            event: f.eventName,
            choice: f.choice,
            start: f.start,
            end: f.end,
            access: f.accessEvidence.summary,
          })),
        )}\n`
      : '') +
    `CURRENT DAYS:\n${JSON.stringify(days)}\n` +
    (memory.catalog.length
      ? `CATALOG (ref | name | category | city | brief):\n${catalogPromptLines(memory.catalog)}\n`
      : '') +
    (chat ? `RECENT CHAT:\n${chat}\n` : '') +
    `USER REQUEST: ${message}`
  );
}

/** Memory reconstructed from the saved plan so planner agents/budget math can run. */
function memoryFromPlan(request: TripPlanRequest, plan: Record<string, unknown>): TripMemory {
  const memory = new TripMemory(request);
  const parse = <T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, v: unknown): T | null => {
    const r = schema.safeParse(v);
    return r.success ? r.data : null;
  };
  memory.weather = parse(weatherReportSchema, plan.weather);
  memory.safety = parse(safetyReportSchema, plan.safety);
  memory.travel = parse(travelPlanSchema, plan.travel);
  memory.hotels = parse(hotelsPlanSchema, plan.hotels);
  return memory;
}

function money(n: number, currency: string): string {
  return `${Math.round(n).toLocaleString('en-IN')} ${currency}`;
}

/**
 * Run one chat edit against a saved trip. The stored JSON is only replaced
 * after the patch validates, the new itinerary re-parses, and the budget cap
 * holds; otherwise only the chat turn is saved.
 */
export async function editTrip(
  row: AiTripRow,
  message: string,
  deps: Partial<TripEditorDeps> = {}
): Promise<TripEditResult> {
  const saveTrip = deps.saveTrip ?? saveTripGuarded;
  const stored = savedPlanSchema.safeParse(row.generatedItinerary);
  if (!stored.success) {
    throw new TripEditRejected('Saved trip has no valid itinerary to edit.');
  }
  const plan = stored.data;
  const originalJson = row.generatedItinerary as Record<string, unknown>;
  const request = requestFromTrip(row, plan);
  const history = Array.isArray(row.chatHistory) ? (row.chatHistory as TripChatEntry[]) : [];
  const now = new Date().toISOString();

  const memory = memoryFromPlan(request, originalJson);
  await (deps.loadCatalog ?? loadCatalog)(memory);

  const acceptedFestivals = Array.isArray(originalJson.accepted_festivals)
    ? (originalJson.accepted_festivals as AcceptedFestivalRecord[])
    : [];
  const llm = deps.llm ?? getTripPlannerLlm();
  let patch: TripEditPatch;
  try {
    patch = await llm.completeJson({
      system: EDITOR_SYSTEM,
      user: buildEditorPrompt(request, plan.itinerary, plan.budget, memory, history, message, acceptedFestivals),
      schema: tripEditPatchSchema,
      temperature: 0.2,
    });
  } catch (err) {
    // Model output that never matched the patch schema is not the client's fault.
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      console.warn(`[trip-editor] ${row.id}: unusable model patch: ${err.message}`);
      throw new TripEditRejected('The model returned an edit that could not be validated.');
    }
    throw err;
  }

  const respond = async (
    status: TripEditResult['status'],
    mode: TripEditResult['mode'],
    reply: string,
    next: { plan: Record<string, unknown>; itinerary: ItineraryPlan; changedDays: number[] } | null
  ): Promise<TripEditResult> => {
    const messages: TripChatEntry[] = [
      ...history,
      { role: 'user' as const, content: message, at: now },
      {
        role: 'assistant' as const,
        content: reply,
        at: now,
        status,
        mode,
        changed_days: next?.changedDays ?? [],
      },
    ].slice(-CHAT_HISTORY_LIMIT);

    const set: TripRowUpdate = { chatHistory: messages };
    if (next) {
      set.generatedItinerary = { ...originalJson, edit_proposal: { id: randomUUID(), next: next.plan, changed: next.changedDays } };

    }
    if (!(await saveTrip(row.id, originalJson, set))) throw new TripEditConflict();

    const changed = next?.changedDays ?? [];
    return {
      trip_id: row.id,
      status,
      mode,
      reply,
      changed_days: changed,
      before: changed.map((i) => ({ index: i, day: plan.itinerary.days[i] })),
      after: next ? changed.map((i) => ({ index: i, day: next.itinerary.days[i] })) : [],
      proposal_id: next ? (set.generatedItinerary as any).edit_proposal.id : undefined,
      plan: next?.plan ?? originalJson,
      messages,
    };
  };

  if (patch.status === 'clarify' || patch.status === 'refuse') {
    return respond(patch.status, 'none', patch.reply, null);
  }

  let itinerary: ItineraryPlan;
  let changedDays: number[];
  let mode: TripEditResult['mode'] = 'patch';
  let reply = patch.reply;
  const budgetNotes: string[] = patch.budget_note ? [patch.budget_note] : [];

  if (patch.status === 'needs_regen') {
    if (!REGEN_ENABLED) {
      return respond(
        'clarify',
        'none',
        `${patch.reply} That edit needs a bigger rework — try a more specific change, or plan the trip again.`,
        null
      );
    }
    // Hard edit: re-run only the itinerary agent on the saved context.
    const instruction = patch.regen_instruction || message;
    console.info(`[trip-editor] ${row.id}: partial regen (itinerary only): ${instruction}`);
    memory.itinerary = plan.itinerary;
    memory.scratch.edit_instruction = instruction;
    await new ItineraryAgent(llm).run(memory);
    const regen = memory.itinerary!;
    if (regen.days.length !== plan.itinerary.days.length) {
      return respond(
        'clarify',
        'none',
        "I couldn't rework the plan without changing the number of days. Try a smaller change?",
        null
      );
    }
    regen.days.forEach((d, i) => {
      d.date = plan.itinerary.days[i].date;
    });
    itinerary = itineraryPlanSchema.parse(memory.itinerary);
    changedDays = itinerary.days.map((_, i) => i);
    mode = 'itinerary_regen';
    reply = `${patch.reply} (Reworked the whole itinerary for this one.)`;
  } else {
    const errors = validatePatch(patch, plan.itinerary.days.length);
    if (errors.length) {
      console.warn(`[trip-editor] ${row.id}: rejected patch: ${errors.join('; ')}`);
      throw new TripEditRejected(`The edit could not be applied: ${errors.join('; ')}`);
    }
    ({ itinerary, changedDays } = applyPatch(plan.itinerary, patch, memory.catalog));
    memory.itinerary = itinerary;
  }

  const draft = reconcileBudget(memory);
  if (!draft.within_budget) {
    return respond(
      'clarify', 'none',
      `That change would bring the trip to ${money(draft.total, draft.currency)}, ` +
        `over your ${money(request.budget.amount, draft.currency)} cap. Try a cheaper activity or stay.`,
      null
    );
  }

  for (const [i, day] of plan.itinerary.days.entries()) {
    for (const stop of day.stops.filter(s => s.locked)) {
      const next = itinerary.days[i];
      if (next.stops.findIndex(s => s.name === stop.name && s.place_id === stop.place_id) !== day.stops.indexOf(stop) ||
          ['morning', 'afternoon', 'evening'].some(slot => (day as any)[slot].includes(stop.name) && (next as any)[slot] !== (day as any)[slot]))
        throw new TripEditRejected(`Day ${i+1}: locked stop ${stop.name} must be preserved.`);
      next.stops = next.stops.map(s => s.name === stop.name ? { ...s, locked: true } : s);
    }
  }
  memory.itinerary = itinerary;
  const suggestions = [...plan.budget.suggestions, ...budgetNotes].slice(-8);
  const budget = budgetBreakdownSchema.parse(reconcileBudget(memory, suggestions));
  const prevMeta = (originalJson.meta ?? {}) as Record<string, unknown>;
  const { edit_proposal: _pending, edit_undo: _undo, ...basePlan } = originalJson;
  const nextPlan: Record<string, unknown> = {
    ...basePlan,
    itinerary,
    budget,
    checks: checkItinerary(itinerary.days, budget.total, request.budget.amount),
    meta: {
      ...prevMeta,
      grounding: groundingStats(
        itinerary,
        memory.catalog,
        memory.catalogScope,
        memory.groundingEnabled
      ),
      edit_count: (Number(prevMeta.edit_count) || 0) + 1,
      last_edited_at: now,
    },
  };
  return respond('proposed', mode, `Proposed: ${reply} Review the estimates before applying.`, { plan: nextPlan, itinerary, changedDays });
}

/** The pending server-generated candidate is the only payload Apply accepts. */
export async function decideTripEdit(row: AiTripRow, action: 'apply' | 'reject' | 'undo', proposalId?: string, deps: Partial<TripEditorDeps> = {}): Promise<Record<string, unknown>> {
  const original = row.generatedItinerary as Record<string, any>;
  if (!original) throw new TripEditRejected('No saved plan.');
  let next: Record<string, any>;
  if (action === 'undo') {
    if (!original.edit_undo) throw new TripEditConflict();
    next = original.edit_undo;
  } else {
    const pending = original.edit_proposal;
    if (!pending || pending.id !== proposalId) throw new TripEditConflict();
    if (action === 'apply') {
      const candidate = savedPlanSchema.parse(pending.next);
      const cap = requestFromTrip(row, candidate).budget.amount;
      if (checkItinerary(candidate.itinerary.days, candidate.budget.total, cap).some(c => c.status === 'conflict'))
        throw new TripEditRejected('Resolve the deterministic contradictions before applying this proposal.');
    }
    const { edit_proposal: _proposal, edit_undo, festival_undo: _festivalUndo, ...base } = original;
    next = action === 'apply'
      ? { ...pending.next, edit_undo: base }
      : { ...base, ...(edit_undo ? { edit_undo } : {}), ...(original.festival_undo ? { festival_undo: original.festival_undo } : {}) };
  }
  if (!await (deps.saveTrip ?? saveTripGuarded)(row.id, original, {
    generatedItinerary: next, packingList: null, packingListHash: null, packingListGeneratedAt: null,
  })) throw new TripEditConflict();
  return next;
}

export async function lockTripStop(row: AiTripRow, dayIndex: number, name: string, locked: boolean): Promise<Record<string, unknown>> {
  const original = row.generatedItinerary as Record<string, any>;
  const next = structuredClone(original);
  const stop = next?.itinerary?.days[dayIndex]?.stops?.find((s: any) => s.name === name);
  if (!stop) throw new TripEditRejected('Stop not found.');
  stop.locked = locked;
  delete next.edit_proposal; delete next.edit_undo; delete next.festival_undo;
  if (!await saveTripGuarded(row.id, original, {generatedItinerary:next})) throw new TripEditConflict();
  return next;
}

export async function updateDayRoute(row: AiTripRow, input: {
  index:number; date:string; expected:string; stops:{key:string;locked:boolean}[]
}) {
  const original = row.generatedItinerary as Record<string,any>;
  const next = structuredClone(original);
  const day = next.itinerary?.days?.[input.index];
  if (!day || day.date!==input.date || next.edit_proposal) throw new TripEditConflict();
  const existing = dayStops(day);
  if (routeVersion(existing)!==input.expected) throw new TripEditConflict();
  const available = new Map(existing.map(stop=>[stopKey(stop),stop]));
  const ids = input.stops.filter(({key})=>!available.has(key)).map(({key})=>{
    const parsed=z.string().uuid().safeParse(key.slice(3));
    if (!key.startsWith('id:') || !parsed.success) throw new TripEditRejected('Choose an available place.');
    return parsed.data;
  });
  if(ids.length){
    const records=await db.select().from(places).where(inArray(places.id,ids));
    for(const p of records) available.set('id:'+p.id,{
      name:p.name,place_id:p.id,from_catalog:true,category:p.category,
      lat:p.lat===null?null:Number(p.lat),lng:p.lng===null?null:Number(p.lng)
    });
  }
  const stops=input.stops.map(({key,locked})=>{
    const stop=available.get(key);
    if(!stop)throw new TripEditRejected('A selected place is no longer available.');
    return {...stop,locked};
  });
  try { next.itinerary.days[input.index]=reviseDay(day,stops); }
  catch(error){throw new TripEditRejected((error as Error).message);}
  delete next.edit_undo;
  delete next.festival_undo;
  if(!await saveTripGuarded(row.id,original,{generatedItinerary:next}))throw new TripEditConflict();
  return next;
}

/** Validate and apply an accepted D07 festival calendar proposal once with optimistic concurrency. */
export async function applySavedFestivalProposal(
  row: AiTripRow,
  rawProposal: unknown,
  deps: Partial<TripEditorDeps> = {},
): Promise<{ plan: Record<string, unknown>; preview: FestivalProposalPreview; revision: string }> {
  const original = row.generatedItinerary as Record<string, unknown> | null;
  if (!original) throw new FestivalProposalError('invalid_plan', 'No saved plan.', 422);
  const stored = savedPlanSchema.safeParse(original);
  const cap = stored.success ? requestFromTrip(row, stored.data).budget.amount : undefined;
  const { plan: nextPlan, preview } = applyFestivalProposal(original, rawProposal, cap);
  const saved = await (deps.saveTrip ?? saveTripGuarded)(row.id, original, {
    generatedItinerary: nextPlan,
    packingList: null,
    packingListHash: null,
    packingListGeneratedAt: null,
  });
  if (!saved) {
    throw new FestivalProposalError(
      'stale_revision',
      'Trip was changed by another request; reload and review the festival preview again.',
      409,
    );
  }
  return {
    plan: nextPlan,
    preview,
    revision: computeTripRevision(nextPlan),
  };
}

/** Undo the last applied festival proposal on a saved trip with revision verification. */
export async function undoSavedFestivalProposal(
  row: AiTripRow,
  expectedRevision?: string,
  deps: Partial<TripEditorDeps> = {},
): Promise<{ plan: Record<string, unknown>; revision: string }> {
  const original = row.generatedItinerary as Record<string, unknown> | null;
  if (!original) throw new FestivalProposalError('invalid_plan', 'No saved plan.', 422);
  const restored = undoFestivalProposal(original, expectedRevision);
  const saved = await (deps.saveTrip ?? saveTripGuarded)(row.id, original, {
    generatedItinerary: restored,
    packingList: null,
    packingListHash: null,
    packingListGeneratedAt: null,
  });
  if (!saved) {
    throw new FestivalProposalError(
      'stale_revision',
      'Trip was changed by another request; reload before undoing.',
      409,
    );
  }
  return {
    plan: restored,
    revision: computeTripRevision(restored),
  };
}
