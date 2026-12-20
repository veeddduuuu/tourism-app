import '../config';

import { planTrip, tripPlanRequestSchema } from '../tripPlanner';

/**
 * Spec 01 acceptance check: for demo city content packs, the share of named
 * activity stops that resolve to catalog places (meta.grounding) must reach
 * the target (TRIP_PLANNER_MATCH_TARGET, default 0.6). Runs the real planner,
 * so it needs OPENROUTER_API_KEY + DATABASE_URL and uses OpenRouter quota (~7 LLM calls
 * per city). Nothing is saved.
 *
 *   npm run eval:grounding
 *   npm run eval:grounding -- --cities Jaipur,Varanasi
 */

const DEFAULT_CITIES = ['Jaipur', 'Varanasi', 'New Delhi'];

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function isoInDays(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  const cities = (argValue('--cities') ?? DEFAULT_CITIES.join(','))
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  let failed = 0;
  for (const city of cities) {
    const request = tripPlanRequestSchema.parse({
      destination: city,
      origin: 'Mumbai',
      start_date: isoInDays(10),
      end_date: isoInDays(12),
      budget: { amount: 45000, currency: 'INR' },
      travelers: 2,
      preferences: { interests: ['history', 'culture', 'food'], pace: 'moderate' },
    });
    const started = Date.now();
    try {
      const plan = await planTrip(request);
      const g = plan.meta.grounding;
      const offCatalog = plan.itinerary.days
        .flatMap((d) => d.stops ?? [])
        .filter((s) => !s.from_catalog)
        .map((s) => s.name);
      const ok = Boolean(g?.meets_target);
      if (!ok) failed += 1;
      console.log(
        `${ok ? 'PASS' : 'FAIL'}  ${city.padEnd(10)} ${g?.catalog_stops ?? 0}/${g?.named_stops ?? 0} stops from catalog ` +
          `(${Math.round((g?.catalog_ratio ?? 0) * 100)}%, target ${Math.round((g?.target_ratio ?? 0) * 100)}%), ` +
          `catalog=${g?.catalog_places ?? 0}, ${Math.round((Date.now() - started) / 1000)}s`
      );
      if (offCatalog.length) console.log(`      not in catalog (flagged from_catalog=false): ${offCatalog.join(', ')}`);
    } catch (err) {
      failed += 1;
      console.log(`ERROR ${city}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[eval:grounding] failed:', err);
  process.exit(1);
});
