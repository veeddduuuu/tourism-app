import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { festivalReminders, festivals } from '../db/schema';
import { getAuthUserId, requireAuth } from '../middleware/auth';

// Festival reminders. Rows are stored and owned server-side; delivery needs a
// notification provider, which is still an open product decision, so the
// response says so (`delivery: "not_configured"`) instead of implying a push.
const router = Router();

router.use(requireAuth);

// No sender/scheduler adapter exists yet. A provider name in the environment
// cannot establish that notifications are operational.
const DELIVERY = 'not_configured';

function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const timezoneSchema = z.string().min(1).max(64).refine(isTimeZone, 'Unknown time zone');

const createSchema = z.object({
  festivalId: z.string().uuid(),
  remindAt: z.string().datetime({ offset: true }),
  timezone: timezoneSchema.default('Asia/Kolkata'),
  note: z.string().trim().max(280).nullish(),
});

const updateSchema = z
  .object({
    remindAt: z.string().datetime({ offset: true }).optional(),
    timezone: timezoneSchema.optional(),
    note: z.string().trim().max(280).nullish(),
    cancelled: z.boolean().optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' });

const selectReminder = {
  id: festivalReminders.id,
  festivalId: festivalReminders.festivalId,
  festivalName: festivals.name,
  festivalMonth: festivals.month,
  remindAt: festivalReminders.remindAt,
  timezone: festivalReminders.timezone,
  deliveryState: festivalReminders.deliveryState,
  note: festivalReminders.note,
  updatedAt: festivalReminders.updatedAt,
};

function idParam(req: Request): string | null {
  const id = z.string().uuid().safeParse(req.params.id);
  return id.success ? id.data : null;
}

function inFuture(iso: string): boolean {
  return new Date(iso).getTime() > Date.now();
}

// GET /reminders — the caller's festival reminders, soonest first
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db
      .select(selectReminder)
      .from(festivalReminders)
      .innerJoin(festivals, eq(festivalReminders.festivalId, festivals.id))
      .where(eq(festivalReminders.userId, getAuthUserId(req)!))
      .orderBy(asc(festivalReminders.remindAt));
    res.json({ data: rows, total: rows.length, delivery: DELIVERY });
  } catch (err) {
    next(err);
  }
});

// POST /reminders — create or replace the reminder for a festival
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = createSchema.parse(req.body);
    if (!inFuture(body.remindAt)) {
      res.status(422).json({ error: 'Reminder time must be in the future', code: 'reminder_in_past' });
      return;
    }
    const [festival] = await db
      .select({ id: festivals.id })
      .from(festivals)
      .where(eq(festivals.id, body.festivalId))
      .limit(1);
    if (!festival) {
      res.status(404).json({ error: 'Festival not found' });
      return;
    }

    const values = {
      remindAt: new Date(body.remindAt),
      timezone: body.timezone,
      note: body.note ?? null,
      deliveryState: 'scheduled',
      updatedAt: new Date(),
    };
    const [row] = await db
      .insert(festivalReminders)
      .values({ ...values, userId: getAuthUserId(req)!, festivalId: body.festivalId })
      .onConflictDoUpdate({
        target: [festivalReminders.userId, festivalReminders.festivalId],
        set: values,
      })
      .returning();
    res.status(201).json({ data: row, delivery: DELIVERY });
  } catch (err) {
    next(err);
  }
});

// PATCH /reminders/:id — reschedule, edit the note, or cancel
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = idParam(req);
    const body = updateSchema.parse(req.body);
    if (body.remindAt && !inFuture(body.remindAt)) {
      res.status(422).json({ error: 'Reminder time must be in the future', code: 'reminder_in_past' });
      return;
    }

    const set: Partial<typeof festivalReminders.$inferInsert> = { updatedAt: new Date() };
    if (body.remindAt) set.remindAt = new Date(body.remindAt);
    if (body.timezone) set.timezone = body.timezone;
    if (body.note !== undefined) set.note = body.note ?? null;
    if (body.cancelled !== undefined) set.deliveryState = body.cancelled ? 'cancelled' : 'scheduled';

    const rows = id
      ? await db
          .update(festivalReminders)
          .set(set)
          .where(and(eq(festivalReminders.id, id), eq(festivalReminders.userId, getAuthUserId(req)!)))
          .returning()
      : [];
    if (!rows.length) {
      res.status(404).json({ error: 'Reminder not found' });
      return;
    }
    res.json({ data: rows[0], delivery: DELIVERY });
  } catch (err) {
    next(err);
  }
});

// DELETE /reminders/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = idParam(req);
    const rows = id
      ? await db
          .delete(festivalReminders)
          .where(and(eq(festivalReminders.id, id), eq(festivalReminders.userId, getAuthUserId(req)!)))
          .returning({ id: festivalReminders.id })
      : [];
    if (!rows.length) {
      res.status(404).json({ error: 'Reminder not found' });
      return;
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
