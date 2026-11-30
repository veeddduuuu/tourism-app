import { and, eq, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { aiTrips } from '../db/schema';

export type AiTripRow = typeof aiTrips.$inferSelect;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ownership rule shared by GET /ai/trip/:id, the editor, the reroute API and
 * packing lists: saved trips are visible to their owner only. Anonymous access
 * is not an approved product mode, so ownerless rows are unreachable too.
 */
export function canAccessTrip(trip: Pick<AiTripRow, 'userId'>, userId: string | null): boolean {
  return Boolean(userId) && trip.userId === userId;
}

/**
 * Load a saved trip by `ai_trips.id` or by the planner's `trip_id` inside
 * `generated_itinerary`. Trips owned by someone else resolve to null (404,
 * not 403, so ids cannot be probed).
 */
export async function findTripForUser(
  id: string,
  userId: string | null
): Promise<AiTripRow | null> {
  if (!userId) return null;
  const byPlannerId = sql`${aiTrips.generatedItinerary}->>'trip_id' = ${id}`;
  // ai_trips.id is a uuid column: comparing it to a non-uuid string is a
  // Postgres error, so only match the row id when the input is a uuid.
  const rows = await db
    .select()
    .from(aiTrips)
    .where(and(eq(aiTrips.userId, userId), UUID_RE.test(id) ? or(eq(aiTrips.id, id), byPlannerId) : byPlannerId))
    .limit(1);
  const trip = rows[0];
  if (!trip || !canAccessTrip(trip, userId)) return null;
  return trip;
}
