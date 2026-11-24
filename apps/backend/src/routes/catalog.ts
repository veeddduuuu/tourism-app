import { Router } from 'express';
import { z } from 'zod';
import { eq, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { states, cities, places, traditionalFoods, recipes, festivals, historyEntries } from '../db/schema';

const router = Router();

// Counts describe stored records, not an assertion of editorial completeness.
router.get('/stats', async (_req, res, next) => {
  try {
    const result = await db.execute(sql`select
      (select count(*)::int from ${states}) as states,
      (select count(*)::int from ${places}) as places,
      (select count(*)::int from ${traditionalFoods}) as foods,
      (select count(*)::int from ${recipes} where jsonb_typeof(${recipes.ingredients}) = 'array'
        and jsonb_array_length(${recipes.ingredients}) > 0 and jsonb_typeof(${recipes.steps}) = 'array'
        and jsonb_array_length(${recipes.steps}) > 0) as recipes,
      (select count(*)::int from ${festivals}) as festivals,
      (select count(*)::int from ${historyEntries}) as history`);
    res.json({ counts: result.rows[0], measuredAt: new Date().toISOString(),
      note: 'Stored catalog records. Recipes count only entries with ingredients and steps. Editorial coverage is expanding.',
      targets: { states: 28, places: 500, recipes: 300, history: 200, videos: 50, clothing: 30, translationLanguages: 22 } });
  } catch (err) { next(err); }
});

router.get('/states', async (_req, res, next) => {
  try {
    const data = await db.select({
      id: states.id, name: states.name, capital: states.capital, region: states.region,
      language: states.language, description: states.description, imageUrl: states.imageUrl,
      bestSeason: states.bestSeason, source: states.source,
      placeCount: sql<number>`count(${places.id})`.mapWith(Number),
    }).from(states).leftJoin(cities, eq(cities.stateId, states.id))
      .leftJoin(places, eq(places.cityId, cities.id)).groupBy(states.id).orderBy(states.name);
    res.json({ data });
  } catch (err) { next(err); }
});
// Text-only public catalog snapshot. Never includes users, tokens or personal trips.
router.get('/pack', async (req, res, next) => {
  try {
    const { state } = z.object({ state: z.string().trim().min(1).max(80) }).parse(req.query);
    const [region] = await db.select({ id:states.id,name:states.name,description:states.description,
      capital:states.capital,language:states.language,bestSeason:states.bestSeason,source:states.source })
      .from(states).where(sql`lower(${states.name}) = lower(${state})`).limit(1);
    if(!region){res.status(404).json({error:'This region is not in the catalog',code:'region_not_found'});return;}
    const [placeRows,foodRows,festivalRows,historyRows] = await Promise.all([
      db.select({id:places.id,title:places.name,description:places.historyBrief,source:places.source,
        city:cities.name,category:places.category,timings:places.timings,entryFee:places.entryFee})
        .from(places).innerJoin(cities,eq(places.cityId,cities.id)).where(eq(cities.stateId,region.id)).orderBy(places.name,places.id).limit(201),
      db.select({id:traditionalFoods.id,title:traditionalFoods.name,description:traditionalFoods.description,
        source:traditionalFoods.source,category:traditionalFoods.category,ingredients:recipes.ingredients,steps:recipes.steps})
        .from(traditionalFoods).leftJoin(recipes,eq(recipes.foodId,traditionalFoods.id)).where(eq(traditionalFoods.stateId,region.id)).orderBy(traditionalFoods.name,traditionalFoods.id).limit(201),
      db.select({id:festivals.id,title:festivals.name,description:festivals.description,source:festivals.source,
        month:festivals.month,traditions:festivals.traditions})
        .from(festivals).where(or(eq(festivals.stateId,region.id),eq(festivals.isNational,true))).orderBy(festivals.name,festivals.id).limit(201),
      db.select({id:historyEntries.id,title:historyEntries.eventTitle,description:historyEntries.description,
        source:historyEntries.source,year:historyEntries.year,era:historyEntries.era})
        .from(historyEntries).innerJoin(places,eq(historyEntries.placeId,places.id)).innerJoin(cities,eq(places.cityId,cities.id))
        .where(eq(cities.stateId,region.id)).orderBy(historyEntries.year,historyEntries.id).limit(201),
    ]);
    res.json({version:1,downloadedAt:new Date().toISOString(),region,
      truncated:[placeRows,foodRows,festivalRows,historyRows].some(rows=>rows.length>200),
      places:placeRows.slice(0,200),foods:foodRows.slice(0,200),festivals:festivalRows.slice(0,200),history:historyRows.slice(0,200),
      note:'Text-only catalog snapshot. Festival months are approximate. Prices, hours and cultural details may change. National festivals included. No maps, media, live weather or private trips are stored.'});
  } catch(err){next(err);}
});
export default router;
