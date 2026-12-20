import { generatePhotoTryOn, normalizeTryOnPhoto, photoTryOnBody, photoTryOnOutfits, reservePhotoTryOn } from '../services/photoTryOn';
import { isOpenRouterConfigured, OpenRouterError } from '../services/openrouter';
import { tripAttemptId } from "../services/tripAttempt";
import { photoRequest, recognize } from '../services/monument';
import { places, cities } from '../db/schema';
import { and, inArray } from 'drizzle-orm';
import { pilgrimageGuide } from '../services/pilgrimage';
import { tripFestivals } from '../services/tripFestivals';
import { chatLanguage, chatTurns } from '../services/chatRequest';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { eq, desc, sql } from 'drizzle-orm';
import { db } from '../db';
import { aiTrips } from '../db/schema';
import {
  aiLimiter,
  placeChatLimiter,
  placeHubLimiter,
  tripAssistLimiter,
  tryOnLimiter,
} from '../middleware/rateLimit';
import { getAuthUserId, optionalAuth, requireAuth } from '../middleware/auth';
import { logUpstreamError } from '../middleware/errorHandler';
import { cacheGet, cacheSet } from '../db/redis';
import {
  generateGroundedStory,
  generatePlaceChatReply,
  generateStory,
  PlaceChatError,
  StoryGenerationError,
} from '../services/placeNarration';
import { retrieveStoryContext } from '../services/catalog';
import {
  hasStoryMaterial,
  storyEvidenceCount,
  storyFallbackNotice,
} from '../services/storyGrounding';
import {
  applySavedFestivalProposal,
  decideTripEdit,
  editTrip,
  lockTripStop,
  TripEditConflict,
  TripEditRejected,
  undoSavedFestivalProposal,
  updateDayRoute,
} from '../services/tripEditor';
import { FestivalProposalError } from '../services/festivalProposal';
import { findTripForUser } from '../services/tripStore';
import { planWeatherReroute } from '../services/weatherReroute';
import { itineraryDaySchema } from '../tripPlanner/types';
import { loadPlaceFactsOnly, loadPlaceHub } from '../services/placeHub';
import { getOutfit, outfitsForLocation, tryOnImageUrl } from '../services/tryOn';
import { parseQuery } from '../utils/parseQuery';
import {
  planTrip,
  tripPlanRequestSchema,
  OpenRouterRateLimited,
  TripPlannerConfigError,
} from '../tripPlanner';
import { TripBudgetUnmetError } from '../tripPlanner/orchestrator';
import { TripTransportUnmetError } from '../tripPlanner/agents/travel';

import {briefInput,readBrief} from '../tripPlanner/brief';

const router = Router();

router.post('/trip/brief', aiLimiter, async (req,res)=>{
  const input=briefInput.safeParse(req.body);
  if(!input.success){res.status(400).json({error:"Check your trip details and try again.",code:"validation_error"});return;}
  try {res.json(await readBrief(input.data));}
  catch (err) {
    if (sendPlannerError(req, res, err, 'Aarohi')) return;
    res.status(503).json({error:"Could not read that message. Please try again.",code:"brief_unavailable"});
  }
});

const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Serialize travel legs with both from/to and from_place/to_place for clients. */
function serializePlan(plan: Awaited<ReturnType<typeof planTrip>>) {
  return {
    ...plan,
    travel: {
      ...plan.travel,
      to_destination: plan.travel.to_destination.map((leg) => ({
        mode: leg.mode,
        from: leg.from_place,
        to: leg.to_place,
        from_place: leg.from_place,
        to_place: leg.to_place,
        duration_hours: leg.duration_hours,
        estimated_cost: leg.estimated_cost,
        notes: leg.notes,
      })),
    },
  };
}

// POST /ai/trip/plan — multi-agent trip planner (weather∥travel∥safety → … → critic)
router.post(
  '/trip/plan',
  aiLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = tripPlanRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid trip plan request',
          detail: parsed.error.flatten(),
        });
        return;
      }

      const pilgrimage = parsed.data.preferences.pilgrimage ? pilgrimageGuide(parsed.data.destination) : null;
      if (parsed.data.preferences.pilgrimage && !pilgrimage) {
        res.status(422).json({error:"Pilgrimage guidance is currently limited to Amritsar",code:"unsupported_circuit"});
        return;
      }
      const userId = getAuthUserId(req);
      const key = req.get('Idempotency-Key');
      if (key && !z.string().uuid().safeParse(key).success) {
        res.status(400).json({ error: 'Invalid trip request key', code: 'validation_error' });
        return;
      }
      const attemptId = userId && key ? tripAttemptId(userId, key, parsed.data) : undefined;
      const findAttempt = async () => {
        if (!attemptId || !userId) return null;
        const [trip] = await db.select({ itinerary: aiTrips.generatedItinerary })
          .from(aiTrips).where(and(eq(aiTrips.id, attemptId), eq(aiTrips.userId, userId))).limit(1);
        return trip?.itinerary as Record<string, unknown> | null | undefined;
      };
      const existing = await findAttempt().catch(() => null);
      if (existing) {
        res.json({ ...existing, saved_trip_id: attemptId });
        return;
      }

      const plan = await planTrip(parsed.data);
      const festival_overlay = await tripFestivals(db, parsed.data.destination, plan.itinerary.days)
        .catch(() => ({status: "unavailable", items: []}));
      const payload = { ...serializePlan(plan), ...(pilgrimage ? { pilgrimage } : {}), festival_overlay };

      // Trips are owner-only, so only signed-in plans are saved. `saved_trip_id`
      // tells the client whether editing / weather reroute by id is possible.
      let savedTripId: string | null = null;
      if (userId) {
        try {
          // The itinerary already contains the inclusive set of travel days.
          const duration = Math.max(plan.itinerary.days.length, 1);
          const [saved] = await db
            .insert(aiTrips)
            .values({
              id: attemptId,
              userId,
              budget: Math.round(parsed.data.budget.amount),
              duration,
              preferences: parsed.data,
              generatedItinerary: payload,
            })
            .onConflictDoNothing({ target: aiTrips.id })
            .returning({ id: aiTrips.id });
          if (attemptId && !saved) {
            const concurrent = await findAttempt();
            if (concurrent) {
              res.json({ ...concurrent, saved_trip_id: attemptId });
              return;
            }
          }
          savedTripId = saved?.id ?? null;
        } catch {
          console.error(`[ai/trip/plan] rid=${req.id} failed to persist trip:`);
        }
      }

      res.json({ ...payload, saved_trip_id: savedTripId });
    } catch (err) {
      if (err instanceof TripBudgetUnmetError) {
        res.status(422).json({ error: err.message, code: 'budget_unmet' });
        return;
      }
      if (err instanceof TripTransportUnmetError) {
        res.status(422).json({ error: err.message, code: 'transport_unmet' });
        return;
      }
      if (sendPlannerError(req, res, err, 'Trip planner')) return;
      logUpstreamError(req, 'ai/trip/plan', err);
      res.status(502).json({
        error: 'Trip planning failed, please try again',
        code: 'upstream_error',
      });
    }
  }
);

// GET /ai/trip/history — the authenticated caller's saved trips
router.get(
  '/trip/history',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = parseQuery(historyQuerySchema, req.query);
      const page = parsed.page ?? 1;
      const limit = parsed.limit ?? 20;
      const userId = getAuthUserId(req);

      if (!userId) {
        res.json({ data: [], total: 0, page, limit });
        return;
      }

      const [rows, countRows] = await Promise.all([
        db
          .select()
          .from(aiTrips)
          .where(eq(aiTrips.userId, userId))
          .orderBy(desc(aiTrips.createdAt))
          .limit(limit)
          .offset((page - 1) * limit),

        db
          .select({ count: sql<number>`count(*)`.mapWith(Number) })
          .from(aiTrips)
          .where(eq(aiTrips.userId, userId)),
      ]);

      const total = countRows[0]?.count ?? 0;

      res.json({ data: rows, total, page, limit });
    } catch (err) {
      next(err);
    }
  }
);

// GET /ai/trip/:id — a single saved trip (owner only)
router.get(
  '/trip/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const trip = id.success ? await findTripForUser(id.data, getAuthUserId(req)) : null;
      if (!trip) {
        res.status(404).json({ error: 'Trip not found' });
        return;
      }

      res.json(trip);
    } catch (err) {
      next(err);
    }
  }
);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const rerouteDaySchema = z.object({
  date: isoDate,
  city: z.string().max(80).optional(),
  theme: z.string().max(200).optional(),
  morning: z.string().max(800).optional(),
  afternoon: z.string().max(800).optional(),
  evening: z.string().max(800).optional(),
  places: z.array(z.string().max(120)).max(12).optional(),
  stops: itineraryDaySchema.shape.stops.optional(),
});

const rerouteBodySchema = z
  .object({
    trip_id: z.string().uuid().optional(),
    date: isoDate.optional(),
    day_index: z.number().int().min(0).optional(),
    destination: z.string().min(1).max(120).optional(),
    day: rerouteDaySchema.optional(),
    assume_bad_weather: z.boolean().default(false),
  })
  .refine((b) => Boolean(b.trip_id || b.day), { message: 'Provide trip_id or day' });

function sendPlannerError(req: Request, res: Response, err: unknown, label: string): boolean {
  if (err instanceof TripPlannerConfigError) {
    logUpstreamError(req, label, err);
    res.status(503).json({ error: `${label} unavailable`, code: 'provider_not_configured' });
    return true;
  }
  if (err instanceof OpenRouterRateLimited) {
    const wait = Math.max(1, Math.ceil(err.retryAfterS ?? 60));
    logUpstreamError(req, label, err);
    res.setHeader('Retry-After', String(wait));
    res.status(429).json({
      error: 'The AI service is busy',
      code: 'ai_rate_limited',
      detail: `Retry in about ${wait}s.`,
    });
    return true;
  }
  if (err instanceof OpenRouterError) {
    logUpstreamError(req, label, err);
    if (err.code === 'timeout') {
      res.status(504).json({ error: `${label} took too long. Please try again.`, code: 'provider_timeout' });
    } else if (['auth_failed', 'credits_exhausted', 'model_unavailable'].includes(err.code)) {
      res.status(503).json({ error: `${label} is temporarily unavailable`, code: 'provider_unavailable' });
    } else {
      res.status(502).json({ error: `${label} could not complete the request. Please try again.`, code: 'upstream_error' });
    }
    return true;
  }
  return false;
}

// POST /ai/trip/weather-alternatives — indoor/covered catalog swaps for a
// weather-stressed day. Body: { trip_id, date | day_index } or { day, destination }.
router.post(
  '/trip/weather-alternatives',
  tripAssistLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = rerouteBodySchema.parse(req.body);
      let day = body.day;
      let destination = body.destination ?? day?.city ?? '';

      if (body.trip_id) {
        const userId = getAuthUserId(req);
        if (!userId) {
          res.status(401).json({ error: 'Unauthorized', code: 'auth_required', detail: 'Sign in to use a saved trip' });
          return;
        }
        const trip = await findTripForUser(body.trip_id, userId);
        const plan = trip?.generatedItinerary as
          | { destination?: string; itinerary?: { days?: unknown[] } }
          | null
          | undefined;
        const days = plan?.itinerary?.days ?? [];
        if (!trip || !days.length) {
          res.status(404).json({ error: 'Trip not found' });
          return;
        }
        const parsedDays = days.map((d) => itineraryDaySchema.safeParse(d));
        const idx = body.date
          ? parsedDays.findIndex((d) => d.success && d.data.date === body.date)
          : body.day_index ?? 0;
        const picked = parsedDays[idx];
        if (!picked || !picked.success) {
          res.status(404).json({ error: 'Day not found in trip' });
          return;
        }
        day = picked.data;
        destination = plan?.destination ?? destination;
      }

      if (!day || !(day.city || destination)) {
        res.status(400).json({ error: 'Provide a day with a city or a destination' });
        return;
      }

      const result = await planWeatherReroute({
        day,
        destination,
        assumeBadWeather: body.assume_bad_weather,
      });
      res.json(result);
    } catch (err) {
      if (sendPlannerError(req, res, err, 'Weather reroute')) return;
      next(err);
    }
  }
);

// GET /ai/trip/:id/chat — saved trip-editor conversation (owner only)
router.get(
  '/trip/:id/chat',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const trip = id.success ? await findTripForUser(id.data, getAuthUserId(req)) : null;
      if (!trip) {
        res.status(404).json({ error: 'Trip not found' });
        return;
      }
      const plan = trip.generatedItinerary as any;
      const pending = plan?.edit_proposal;
      res.json({ trip_id: trip.id, messages: trip.chatHistory ?? [], plan, proposal: pending ? {
        trip_id: trip.id, status: 'proposed', mode: 'patch', proposal_id: pending.id,
        reply: 'Saved proposal. Review before applying.', changed_days: pending.changed,
        before: pending.changed.map((index: number) => ({index,day:plan.itinerary.days[index]})),
        after: pending.changed.map((index: number) => ({index,day:pending.next.itinerary.days[index]})),
        plan: pending.next, messages: trip.chatHistory ?? [],
      } : null });
    } catch (err) {
      next(err);
    }
  }
);

const tripEditBodySchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

// POST /ai/trip/:id/edit — natural-language edit of a saved trip. Returns the
// updated plan plus before/after for the days that changed.
router.post(
  '/trip/:id/edit',
  tripAssistLimiter,
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = tripEditBodySchema.parse(req.body);
      const trip = id.success ? await findTripForUser(id.data, getAuthUserId(req)) : null;
      if (!trip) {
        res.status(404).json({ error: 'Trip not found' });
        return;
      }
      const result = await editTrip(trip, body.message);
      res.json(result);
    } catch (err) {
      if (err instanceof TripEditRejected) {
        res.status(422).json({ error: 'Edit rejected', detail: err.message });
        return;
      }
      if (err instanceof TripEditConflict) {
        res.status(409).json({ error: 'Edit conflict', detail: err.message });
        return;
      }
      if (sendPlannerError(req, res, err, 'Trip editor')) return;
      next(err);
    }
  }
);

router.post('/trip/:id/edit-decision', tripAssistLimiter, requireAuth, async (req, res, next) => {
  try {
    const body = z.object({ action: z.enum(['apply','reject','undo']), proposal_id: z.string().optional() }).parse(req.body);
    const trip = await findTripForUser(z.string().uuid().parse(req.params.id), getAuthUserId(req));
    if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
    res.json({ plan: await decideTripEdit(trip, body.action, body.proposal_id) });
  } catch (err) {
    if (err instanceof TripEditConflict) { res.status(409).json({ error: err.message }); return; }
    if (err instanceof TripEditRejected) { res.status(422).json({ error: err.message }); return; }
    next(err);
  }
});

router.post('/trip/:id/day-route', requireAuth, async (req,res,next) => {
  try {
    const body = z.object({
      index:z.number().int().nonnegative(), date:z.string(), expected:z.string(),
      stops:z.array(z.object({key:z.string().min(1),locked:z.boolean()})).min(1).max(50)
    }).parse(req.body);
    const trip = await findTripForUser(z.string().uuid().parse(req.params.id),getAuthUserId(req));
    if(!trip){res.status(404).json({error:'Trip not found'});return;}
    res.json({plan:await updateDayRoute(trip,body)});
  } catch(err) {
    if(err instanceof TripEditConflict){res.status(409).json({error:err.message});return;}
    if(err instanceof TripEditRejected){res.status(422).json({error:err.message});return;}
    next(err);
  }
});

router.post('/trip/:id/edit-lock', requireAuth, async (req, res, next) => {
  try {
    const body = z.object({day: z.number().int().nonnegative(), name: z.string().min(1), locked: z.boolean()}).parse(req.body);
    const trip = await findTripForUser(z.string().uuid().parse(req.params.id), getAuthUserId(req));
    if (!trip) { res.status(404).json({error:'Trip not found'}); return; }
    res.json({plan:await lockTripStop(trip,body.day,body.name,body.locked)});
  } catch (err) {
    if (err instanceof TripEditConflict) {res.status(409).json({error:err.message});return;}
    if (err instanceof TripEditRejected) {res.status(422).json({error:err.message});return;}
    next(err);
  }
});

// POST /ai/trip/:id/festival-proposal — validate and apply an accepted calendar proposal once
router.post('/trip/:id/festival-proposal', tripAssistLimiter, requireAuth, async (req, res, next) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const trip = id.success ? await findTripForUser(id.data, getAuthUserId(req)) : null;
    if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
    const result = await applySavedFestivalProposal(trip, req.body);
    res.json(result);
  } catch (err) {
    if (err instanceof FestivalProposalError) {
      res.status(err.httpStatus).json({ error: err.message, code: err.code });
      return;
    }
    next(err);
  }
});

// POST /ai/trip/:id/festival-proposal/undo — undo the last applied festival proposal
router.post('/trip/:id/festival-proposal/undo', tripAssistLimiter, requireAuth, async (req, res, next) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const body = z.object({ expectedRevision: z.string().max(128).optional() }).parse(req.body ?? {});
    const trip = id.success ? await findTripForUser(id.data, getAuthUserId(req)) : null;
    if (!trip) { res.status(404).json({ error: 'Trip not found' }); return; }
    const result = await undoSavedFestivalProposal(trip, body.expectedRevision);
    res.json(result);
  } catch (err) {
    if (err instanceof FestivalProposalError) {
      res.status(err.httpStatus).json({ error: err.message, code: err.code });
      return;
    }
    next(err);
  }
});

const STORY_CACHE_TTL = 604800; // 7 days

const storyQuerySchema = z.object({
  state: z.string().min(1).max(80).optional(),
  city: z.string().min(1).max(80).optional(),
  place: z.string().min(1).max(120).optional(),
}).refine((v) => Boolean(v.state || v.city || v.place), {
  message: 'Provide state, city, or place',
});

const placeHubQuerySchema = z.object({
  city: z.string().min(1).max(80),
  place: z.string().max(120).optional(),
  destination: z.string().max(80).optional(),
  date: z.string().max(32).optional(),
});

const placeChatBodySchema = z.object({
  city: z.string().min(1).max(80),
  place: z.string().max(120).optional(),
  destination: z.string().max(80).optional(),
  date: z.string().max(32).optional(),
  language: chatLanguage,
  messages: chatTurns,
});

const tryOnBodySchema = z.object({
  city: z.string().min(1).max(80),
  destination: z.string().max(80).optional(),
  outfitId: z.string().min(1).max(80),
  gender: z.enum(['women', 'men', 'anyone']).default('anyone'),
});

const tryOnOutfitsQuery = z.object({
  city: z.string().min(1).max(80),
  destination: z.string().max(80).optional(),
});

// GET /ai/story?state=&city=&place= — AI narration grounded in catalog
// places/history when available (cached by label + content version).
router.get('/story', aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { state, city, place } = parseQuery(storyQuerySchema, req.query);
    const label = (place || city || state || '').trim().toLowerCase();
    const subject = state || city || place;

    let catalogUnavailable = false;
    const context = await retrieveStoryContext({ state, city, place }).catch((err) => {
      logUpstreamError(req, 'ai/story catalog retrieval', err);
      catalogUnavailable = true;
      return null;
    });

    if (hasStoryMaterial(context)) {
      const key = `story:v2:${label}:${context.version}`;
      const cached = await cacheGet(key);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }
      const story = await generateGroundedStory({ state, city, place }, context);
      console.log(`[metric] story grounded=true evidence=${storyEvidenceCount(context)} rid=${req.id}`);
      const payload = { state: subject, ...story, grounded: true, notice: null, audioUrl: null };
      await cacheSet(key, payload, STORY_CACHE_TTL);
      res.json({ ...payload, cached: false });
      return;
    }

    // Empty or too-thin catalog: still narrate, but say plainly that it is not sourced.
    const evidence = storyEvidenceCount(context);
    const key = `story:v2:ungrounded:${label}:${evidence}`;
    const cached = catalogUnavailable ? null : await cacheGet(key);
    if (cached) {
      res.json({ ...cached, cached: true });
      return;
    }

    const story = await generateStory(state || city || place || 'India', { city, place });
    console.log(`[metric] story grounded=false evidence=${evidence} rid=${req.id}`);
    const payload = {
      state: subject,
      ...story,
      sources: [],
      grounded: false,
      notice: catalogUnavailable
        ? 'The catalog is temporarily unavailable. This story is AI-imagined and may contain inaccuracies.'
        : storyFallbackNotice(evidence),
      audioUrl: null,
    };

    if (!catalogUnavailable) await cacheSet(key, payload, STORY_CACHE_TTL);

    res.json({ ...payload, cached: false });
  } catch (err) {
    if (err instanceof StoryGenerationError) {
      logUpstreamError(req, 'ai/story', err);
      res.status(502).json({ error: 'Story generation failed, please retry', code: 'upstream_error' });
      return;
    }
    next(err);
  }
});

// GET /ai/place-hub — story + foods + places + history + festivals + outfits
router.get('/place-hub', placeHubLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = parseQuery(placeHubQuerySchema, req.query);
    const hub = await loadPlaceHub({
      city: q.city,
      place: q.place || undefined,
      destination: q.destination || undefined,
      date: q.date || undefined,
    });
    res.json(hub);
  } catch (err) {
    next(err);
  }
});

// POST /ai/place-chat — Sthanik Gyaan scoped to a city/place
router.post(
  '/place-chat',
  placeChatLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = placeChatBodySchema.parse(req.body);
      const catalog = await loadPlaceFactsOnly({
        city: body.city,
        place: body.place,
        destination: body.destination,
        date: body.date,
      }).catch((err) => {
        logUpstreamError(req, 'ai/place-chat catalog retrieval', err);
        return null;
      });
      if (!catalog) {
        res.status(503).json({ error: 'Local place information is temporarily unavailable', code: 'catalog_unavailable' });
        return;
      }
      const reply = await generatePlaceChatReply({
        language: body.language,
        city: body.city,
        place: body.place,
        destination: body.destination,
        date: body.date,
        facts: catalog.facts,
        messages: body.messages,
      });
      res.json({ reply, sources: catalog.sources });
    } catch (err) {
      if (err instanceof PlaceChatError) {
        logUpstreamError(req, 'ai/place-chat', err);
        res.status(502).json({ error: 'Place chat failed, please retry', code: 'upstream_error' });
        return;
      }
      next(err);
    }
  }
);

router.get('/try-on/photo/outfits', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ outfits: photoTryOnOutfits() });
});

router.post('/try-on/photo', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, requireAuth, async (req, res) => {
  const userId = getAuthUserId(req);
  if (!userId) return res.status(401).json({ error: 'Sign in to generate a preview.' });
  const body = photoTryOnBody.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Select a valid photo and consent to upload.' });
  const outfits = photoTryOnOutfits();
  if (!outfits.length) return res.status(503).json({ error: 'Photo try-on is unavailable.' });
  const outfit = outfits.find(item => item.garmentId === body.data.garmentId);
  if (!outfit) return res.status(404).json({ error: 'This outfit is unavailable for photo try-on.' });
  let photo: string;
  try {
    photo = await normalizeTryOnPhoto(body.data.photo);
  } catch {
    return res.status(400).json({ error: 'Choose a clear JPEG, PNG or WebP at least 256 pixels on each side.' });
  }
  try {
    if (!await reservePhotoTryOn(userId)) {
      return res.status(429).json({ error: 'Daily try-on limit reached. Try again tomorrow (UTC).' });
    }
  } catch {
    return res.status(503).json({ error: 'Photo try-on is temporarily unavailable.' });
  }
  try {
    const jpeg = await generatePhotoTryOn(photo, outfit.referenceUrl);
    return res.json({ image: 'data:image/jpeg;base64,' + jpeg.toString('base64') });
  } catch (error) {
    const timeout = error instanceof Error && error.name === 'TimeoutError';
    return res.status(timeout ? 504 : 502).json({ error: 'Could not generate the preview. Try again.' });
  }
});

// GET /ai/try-on/outfits
router.get('/try-on/outfits', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = parseQuery(tryOnOutfitsQuery, req.query);
    res.json({ outfits: outfitsForLocation(q.city, q.destination) });
  } catch (err) {
    next(err);
  }
});

// POST /ai/try-on — generate a clothing try-on image URL
router.post('/try-on', tryOnLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = tryOnBodySchema.parse(req.body);
    const outfit = getOutfit(body.outfitId);
    if (!outfit) {
      res.status(404).json({ error: 'Outfit not found' });
      return;
    }
    const imageUrl = tryOnImageUrl(outfit, body.gender);
    res.json({
      outfit,
      gender: body.gender,
      city: body.city,
      imageUrl,
      mode: "concept_illustration",
      disclosure: "External AI illustration of a fictional person. No camera, uploaded photo, fit simulation or AR.",
    });
  } catch (err) {
    next(err);
  }
});


router.post('/monument', aiLimiter, async (req,res,next)=>{
  res.set('Cache-Control','no-store');
  const body = photoRequest.safeParse(req.body);
  if (!body.success) { res.status(400).json({error:'Supply consent, city and a compressed JPEG without EXIF'}); return; }
  if (!isOpenRouterConfigured()) { res.status(503).json({error:'Monument recognition unavailable'}); return; }
  const names = await recognize(body.data.jpeg).catch(()=>null);
  if (!names) { res.status(502).json({error:'Image analysis failed'}); return; }
  try {
    const items = names.length ? await db.select({
      id:places.id, name:places.name, brief:places.historyBrief, source:places.wikipediaUrl,
    }).from(places).innerJoin(cities,eq(cities.id,places.cityId))
      .where(and(eq(sql`lower(${cities.name})`,body.data.city.toLowerCase()),
        inArray(sql`lower(${places.name})`,names))).limit(2) : [];
    res.json({status:items.length?'confirm':'unknown',items});
  } catch (err) { next(err); }
});
export default router;
