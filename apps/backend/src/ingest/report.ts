import '../config';

import { sql } from 'drizzle-orm';
import { db } from '../db';
import { owningCity, type CityCircle } from './assign';
import { loadCitiesPack } from './packs';

/**
 * Read-only catalog quality report: turns the ingest acceptance criteria
 * (docs/CONTENT_DB_INGEST_SPEC.md, "Acceptance criteria") into numbers with
 * pass/fail lines. Exits 1 when a check fails, so it can gate CI or a deploy.
 *
 *   npm run catalog:report
 *   npm run catalog:report -- --json        # machine-readable
 *   npm run catalog:report -- --no-fail     # always exit 0
 *
 * The spec says "a high share" / "hundreds" / "dozens" without numbers; the
 * defaults below are the proposed thresholds (see
 * docs/CONTENT_AI_SPEC_COVERAGE.md) and can be overridden with env vars.
 */

const CATEGORIES = ['heritage', 'temple', 'nature', 'beach', 'hill', 'museum', 'fort', 'other'];

function threshold(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && process.env[name]?.trim() ? n : fallback;
}

const T = {
  minGoodPlaces: threshold('CATALOG_MIN_PLACES', 300), // coords + brief
  minFoods: threshold('CATALOG_MIN_FOODS', 24),
  minFestivals: threshold('CATALOG_MIN_FESTIVALS', 24),
  minHistory: threshold('CATALOG_MIN_HISTORY', 24),
  minImageShare: threshold('CATALOG_MIN_IMAGE_SHARE', 0.8),
  minWikiShare: threshold('CATALOG_MIN_WIKI_SHARE', 0.8),
};

interface Check {
  name: string;
  pass: boolean;
  detail: string;
}

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  const res = (await db.execute(query)) as unknown as { rows: T[] };
  return res.rows;
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : '-');

async function main(): Promise<void> {
  const asJson = process.argv.includes('--json');
  const noFail = process.argv.includes('--no-fail');
  const checks: Check[] = [];

  const [counts] = await rows<Record<string, string>>(sql`
    select
      (select count(*) from states) as states,
      (select count(*) from cities) as cities,
      (select count(*) from places) as places,
      (select count(*) from places where lat is not null and lng is not null
         and length(coalesce(history_brief, '')) >= 40) as good_places,
      (select count(*) from places where jsonb_typeof(images) = 'array' and jsonb_array_length(images) > 0) as with_image,
      (select count(*) from places where coalesce(wikipedia_url, '') <> '') as with_wiki,
      (select count(*) from places where source is not null and updated_at is not null) as with_provenance,
      (select count(*) from traditional_foods) as foods,
      (select count(*) from traditional_foods where state_id is not null) as foods_with_state,
      (select count(*) from recipes where jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) > 0) as recipes_with_steps,
      (select count(*) from festivals) as festivals,
      (select count(*) from history_entries) as history,
      (select count(*) from history_entries where place_id is not null) as history_linked
  `);
  const n = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Number(v)]));

  // 1. Re-running ingest must not duplicate the same external id.
  const dupExt = await rows<{ t: string; external_id: string; c: string }>(sql`
    select 'places' as t, external_id, count(*) as c from places where external_id is not null group by external_id having count(*) > 1
    union all
    select 'foods', external_id, count(*) from traditional_foods where external_id is not null group by external_id having count(*) > 1
    union all
    select 'festivals', external_id, count(*) from festivals where external_id is not null group by external_id having count(*) > 1
    union all
    select 'history', external_id, count(*) from history_entries where external_id is not null group by external_id having count(*) > 1
  `);
  const dupName = await rows<{ city: string; name: string; c: string }>(sql`
    select c.name as city, p.name, count(*) as c
    from places p left join cities c on c.id = p.city_id
    group by c.name, p.name having count(*) > 1
  `);
  checks.push({
    name: 'no duplicate external ids',
    pass: dupExt.length === 0,
    detail: dupExt.length ? dupExt.map((d) => `${d.t}:${d.external_id}×${d.c}`).join(', ') : 'none',
  });
  checks.push({
    name: 'no duplicate place names within a city',
    pass: dupName.length === 0,
    detail: dupName.length ? dupName.map((d) => `${d.city}/${d.name}×${d.c}`).join(', ') : 'none',
  });

  // 2. Clearly past the demo seed (~40 places, a handful of foods/festivals/history).
  checks.push({
    name: `places with coords + brief >= ${T.minGoodPlaces}`,
    pass: n.good_places >= T.minGoodPlaces,
    detail: `${n.good_places} of ${n.places}`,
  });
  checks.push({ name: `foods >= ${T.minFoods}`, pass: n.foods >= T.minFoods, detail: `${n.foods} (${n.recipes_with_steps} with recipe steps)` });
  checks.push({ name: `festivals >= ${T.minFestivals}`, pass: n.festivals >= T.minFestivals, detail: String(n.festivals) });
  checks.push({
    name: `history entries >= ${T.minHistory}`,
    pass: n.history >= T.minHistory,
    detail: `${n.history} (${n.history_linked} linked to a place)`,
  });

  // 3. "A high share" of places with an image / reference link.
  checks.push({
    name: `places with image >= ${pct(T.minImageShare, 1)}`,
    pass: n.places > 0 && n.with_image / n.places >= T.minImageShare,
    detail: `${n.with_image}/${n.places} (${pct(n.with_image, n.places)})`,
  });
  checks.push({
    name: `places with Wikipedia link >= ${pct(T.minWikiShare, 1)}`,
    pass: n.places > 0 && n.with_wiki / n.places >= T.minWikiShare,
    detail: `${n.with_wiki}/${n.places} (${pct(n.with_wiki, n.places)})`,
  });

  // 4. Every allowlisted city exists with coordinates and a valid state FK.
  const cityRows = await rows<{ name: string; lat: string | null; lng: string | null; state: string | null }>(sql`
    select c.name, c.lat, c.lng, s.name as state from cities c left join states s on s.id = c.state_id
  `);
  const byName = new Map(cityRows.map((c) => [c.name.toLowerCase(), c]));
  const pack = loadCitiesPack();
  const badCities = pack.flatMap((spec) => {
    const row = byName.get(spec.name.toLowerCase());
    if (!row) return [`${spec.name}: missing`];
    if (row.lat == null || row.lng == null) return [`${spec.name}: no coords`];
    if (!row.state) return [`${spec.name}: no state`];
    if (row.state !== spec.state) return [`${spec.name}: state ${row.state} ≠ ${spec.state}`];
    return [];
  });
  checks.push({
    name: 'allowlisted cities have coords + valid state',
    pass: badCities.length === 0,
    detail: badCities.length ? badCities.join(', ') : `${pack.length}/${pack.length} ok`,
  });

  // Controlled category set.
  const cats = await rows<{ category: string | null; c: string }>(sql`
    select category, count(*) as c from places group by category order by count(*) desc
  `);
  const offList = cats.filter((c) => !c.category || !CATEGORIES.includes(c.category));
  checks.push({
    name: 'place categories in the controlled set',
    pass: offList.length === 0,
    detail: cats.map((c) => `${c.category ?? 'null'}=${c.c}`).join(' '),
  });

  // Wrong-city attachment: a place nearer another allowlisted city's centre.
  const circles: CityCircle[] = pack.flatMap((spec) => {
    const row = byName.get(spec.name.toLowerCase());
    return row?.lat && row.lng
      ? [{ name: spec.name, lat: Number(row.lat), lng: Number(row.lng), radiusKm: spec.radiusKm ?? 25 }]
      : [];
  });
  const placed = await rows<{ name: string; city: string | null; lat: string; lng: string }>(sql`
    select p.name, c.name as city, p.lat, p.lng
    from places p left join cities c on c.id = p.city_id
    where p.lat is not null and p.lng is not null
  `);
  const misfiled = placed.flatMap((p) => {
    const owner = owningCity({ lat: Number(p.lat), lng: Number(p.lng) }, circles);
    return owner && p.city && owner.name.toLowerCase() !== p.city.toLowerCase()
      ? [`${p.name} (${p.city} → ${owner.name})`]
      : [];
  });
  checks.push({
    name: 'places filed under their nearest allowlisted city',
    pass: misfiled.length === 0,
    detail: misfiled.length ? `${misfiled.length}: ${misfiled.slice(0, 8).join(', ')}${misfiled.length > 8 ? ', …' : ''}` : 'all ok',
  });

  checks.push({
    name: 'places carry provenance (source + updated_at)',
    pass: n.places > 0 && n.with_provenance / n.places >= 0.9,
    detail: `${n.with_provenance}/${n.places} (${pct(n.with_provenance, n.places)}); demo-seed rows have no source`,
  });

  const perCity = await rows<{ city: string; c: string }>(sql`
    select c.name as city, count(p.id) as c from cities c left join places p on p.city_id = c.id
    group by c.name order by count(p.id) asc, c.name limit 8
  `);

  const failed = checks.filter((c) => !c.pass);
  if (asJson) {
    console.log(JSON.stringify({ counts: n, thresholds: T, checks, thinnestCities: perCity }, null, 2));
  } else {
    console.log('Catalog counts');
    console.log(
      `  states=${n.states} cities=${n.cities} places=${n.places} foods=${n.foods} ` +
        `(with state ${pct(n.foods_with_state, n.foods)}) festivals=${n.festivals} history=${n.history}`
    );
    console.log('\nChecks');
    for (const c of checks) console.log(`  ${c.pass ? 'PASS' : 'FAIL'}  ${c.name} — ${c.detail}`);
    console.log(`\nThinnest cities: ${perCity.map((c) => `${c.city}=${c.c}`).join(', ')}`);
    console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  }
  if (failed.length && !noFail) process.exit(1);
}

main().catch((err) => {
  console.error('[catalog:report] failed:', err);
  process.exit(1);
});
