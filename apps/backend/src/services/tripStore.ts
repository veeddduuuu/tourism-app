import { eq, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { aiTrips } from '../db/schema';

export type AiTripRow = typeof aiTrips.$inferSelect;

/**
 * Ownership rule shared by GET /ai/trip/:id, the editor and the reroute API:
 * a trip saved with a user_id is only visible to that user; anonymous trips
 * (user_id null) are reachable by anyone holding the id.
 */
export function canAccessTrip(trip: Pick<AiTripRow, 'userId'>, userId: string | null): boolean {
  return !trip.userId || trip.userId === userId;
}

/**
 * Load a saved trip by `ai_trips.id` or by the planner's `trip_id` inside
 * `generated_itinerary`. Trips owned by another user resolve to null, same
 * as GET /ai/trip/:id.
 */
export async function findTripForUser(
  id: string,
  userId: string | null
): Promise<AiTripRow | null> {
  const rows = await db
    .select()
    .from(aiTrips)
    .where(or(eq(aiTrips.id, id), sql`${aiTrips.generatedItinerary}->>'trip_id' = ${id}`))
    .limit(1);
  const trip = rows[0];
  if (!trip || !canAccessTrip(trip, userId)) return null;
  return trip;
}
