import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { states, cities, festivals } from '../db/schema';
import type { db } from '../db';

export function visitMonths(days: {date:string}[]) {
  return [...new Set(days.map(day => Number(day.date.slice(5,7))))];
}

export async function tripFestivals(database: typeof db, destination:string, days:{date:string}[]) {
  const name = destination.trim().toLowerCase();
  const regions = await database.selectDistinct({id:states.id}).from(states)
    .leftJoin(cities,eq(cities.stateId,states.id))
    .where(or(sql`lower(${states.name}) = ${name}`,sql`lower(${cities.name}) = ${name}`)).limit(2);
  const items = await database.select({
    id:festivals.id, name:festivals.name, month:festivals.month,
    state:states.name, national:festivals.isNational, source:festivals.source,
  }).from(festivals).leftJoin(states,eq(states.id,festivals.stateId))
    .where(and(inArray(festivals.month,visitMonths(days)),
      or(eq(festivals.isNational,true),regions.length === 1 ? eq(festivals.stateId,regions[0].id) : undefined)))
    .orderBy(festivals.month,festivals.name,festivals.id).limit(30);
  return {status:'month_matches', items,
    note:'Seasonal suggestions only. Confirm local dates, crowds and closures before changing your itinerary.'};
}
