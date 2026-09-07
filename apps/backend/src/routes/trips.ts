//  trips router: handles saving trips and generating packing lists
import { Router } from 'express';
import { db } from '../db';
import { aiTrips } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import { generatePackingList, PotliGenerationError } from '../services/potli';

const router = Router();




//
router.post('/', async (req, res) => {
  try {
    const { budget, duration, preferences, itinerary } = req.body;

    const [saved] = await db.insert(aiTrips).values({
      budget,
      duration,
      preferences,
      generatedItinerary: itinerary,
    }).returning();

    res.status(201).json({ data: saved });

  } catch (err) {
    res.status(500).json({ error: 'Failed to save trip' });
  }
});

//


router.post('/:id/packing-list', async (req, res) => {
  try {
    const [trip] = await db
      .select()
      .from(aiTrips)
      .where(sql`${aiTrips.generatedItinerary}->>'trip_id' = ${req.params.id}`)
      .limit(1);
    
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    if (!trip.generatedItinerary) return res.status(422).json({ error: 'Trip has no itinerary yet' });

    if (trip.packingList) {
      return res.json({ data: { ...trip.packingList, cached: true } });
    }

    const inputHash = `${trip.id}-${trip.duration}-${trip.preferences}`;
    const packingList = await generatePackingList(trip, inputHash);

    await db.update(aiTrips).set({
      packingList,
      packingListHash: inputHash,
      packingListGeneratedAt: new Date(),
    }).where(eq(aiTrips.id, trip.id));

    res.json({ data: packingList });

  } catch (err) {
    console.error('[trips/:id/packing-list]', err);
    if (err instanceof PotliGenerationError) {
      return res.status(502).json({ error: 'Packing list generation failed' });
    }
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;

//

