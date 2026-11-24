import fs from 'fs';
import path from 'path';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db';
import { cities, places, states } from '../../db/schema';
import { owningCity, type CityCircle } from '../assign';
import { categoryFromClassIds } from '../category';
import { discoverPlacesAround } from '../clients/wikidata';
import {
  clipBrief,
  fetchWikipediaSummaries,
  loadWikipediaCache,
  lookupWikipediaSummary,
  saveWikipediaCache,
} from '../clients/wikipedia';
import { fmtCoord, haversineKm } from '../geo';
import { loadCitiesPack } from '../packs';
import { IngestStats } from '../stats';
import type { IngestOptions, WikidataPlace } from '../types';

/** Per-city quality funnel: how many discovered records survive each check. */
interface CityFunnel {
  city: string;
  discovered: number;
  inRadius: number;
  nearerOtherCity: number;
  picked: number;
  noArticle: number;
  enrichFailed: number;
  kept: number;
}

interface RetryEntry {
  qid: string;
  name: string;
  city: string;
  title: string;
}

function reportFile(): string {
  return path.resolve(__dirname, '../../../.cache/ingest-places-report.json');
}

function pct(n: number, d: number): string {
  return d ? `${Math.round((n / d) * 100)}%` : '-';
}

function mergeImages(...urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    if (!u) continue;
    if (seen.has(u)) continue;
    seen.add(u);
    out.push(u);
  }
  return out;
}

async function upsertPlace(
  dryRun: boolean,
  row: {
    cityId: string;
    name: string;
    category: string;
    lat: string;
    lng: string;
    historyBrief: string | null;
    images: string[];
    wikipediaUrl: string | null;
    importance: number;
    externalId: string;
    source: string;
  }
): Promise<'inserted' | 'updated'> {
  const byExt = await db
    .select({ id: places.id, cityId: places.cityId })
    .from(places)
    .where(eq(places.externalId, row.externalId))
    .limit(1);

  const byName = byExt[0]
    ? []
    : await db
        .select({ id: places.id })
        .from(places)
        .where(and(eq(places.cityId, row.cityId), eq(places.name, row.name)))
        .limit(1);

  const existing = byExt[0] ?? byName[0];
  const now = new Date();
  const values = {
    name: row.name,
    category: row.category,
    lat: row.lat,
    lng: row.lng,
    historyBrief: row.historyBrief,
    images: row.images,
    wikipediaUrl: row.wikipediaUrl,
    importance: row.importance,
    externalId: row.externalId,
    source: row.source,
    updatedAt: now,
    // row.cityId is the nearest allowlisted city (see owningCity), so it also
    // corrects rows first filed under an overlapping neighbour.
    cityId: row.cityId,
  };

  if (dryRun) return existing ? 'updated' : 'inserted';

  if (existing) {
    await db.update(places).set(values).where(eq(places.id, existing.id));
    return 'updated';
  }

  await db.insert(places).values(values);
  return 'inserted';
}

export async function ingestPlaces(opts: IngestOptions): Promise<IngestStats> {
  const stats = new IngestStats();
  const pack = loadCitiesPack().filter((c) =>
    opts.cityFilter ? c.name.toLowerCase() === opts.cityFilter.toLowerCase() : true
  );

  const cityRows = await db
    .select({
      id: cities.id,
      name: cities.name,
      lat: cities.lat,
      lng: cities.lng,
      stateName: states.name,
    })
    .from(cities)
    .leftJoin(states, eq(cities.stateId, states.id));

  const cityByName = new Map(cityRows.map((c) => [c.name.toLowerCase(), c]));

  // Every allowlisted city (not just --city) so overlap checks see neighbours.
  const circles: CityCircle[] = loadCitiesPack().flatMap((spec) => {
    const row = cityByName.get(spec.name.toLowerCase());
    if (!row?.lat || !row.lng) return [];
    return [{ name: spec.name, lat: Number(row.lat), lng: Number(row.lng), radiusKm: spec.radiusKm ?? 25 }];
  });
  const funnels: CityFunnel[] = [];
  const retry: RetryEntry[] = [];

  loadWikipediaCache();
  const existingPlaceRows = await db
    .select({
      id: places.id,
      externalId: places.externalId,
      historyBrief: places.historyBrief,
      cityId: places.cityId,
      importance: places.importance,
      category: places.category,
    })
    .from(places);
  const existingByQid = new Map(
    existingPlaceRows.filter((p) => p.externalId).map((p) => [p.externalId as string, p])
  );
  const alreadyEnriched = new Set(
    existingPlaceRows
      .filter((p) => p.externalId && p.historyBrief && !opts.refreshWikipedia)
      .map((p) => p.externalId as string)
  );
  if (alreadyEnriched.size > 0) {
    console.log(`[ingest] skipping Wikipedia for ${alreadyEnriched.size} places that already have briefs`);
  }

  for (const spec of pack) {
    const city = cityByName.get(spec.name.toLowerCase());
    if (!city?.id || !city.lat || !city.lng) {
      console.warn(`[ingest] skip places for ${spec.name}: city missing in DB or lacks coords`);
      stats.record('skipped');
      continue;
    }

    const lat = Number(city.lat);
    const lng = Number(city.lng);
    const radius = spec.radiusKm ?? 25;
    const cap = opts.capOverride ?? spec.placeCap ?? 14;
    const fetchLimit = Math.max(cap * 2, 24);

    console.log(`[ingest] places around ${spec.name} (${lat},${lng}) r=${radius}km cap=${cap}`);
    const funnel: CityFunnel = {
      city: spec.name,
      discovered: 0,
      inRadius: 0,
      nearerOtherCity: 0,
      picked: 0,
      noArticle: 0,
      enrichFailed: 0,
      kept: 0,
    };
    funnels.push(funnel);

    let discovered: WikidataPlace[] = [];
    try {
      discovered = await discoverPlacesAround(lat, lng, radius, fetchLimit);
    } catch (err) {
      console.warn(`[ingest] Wikidata failed for ${spec.name}: ${String(err)}`);
      stats.record('failed');
      continue;
    }

    funnel.discovered = discovered.length;
    const inRadius = discovered
      .map((p) => ({ ...p, dist: haversineKm(lat, lng, p.lat, p.lng) }))
      .filter((p) => p.dist <= radius + 1);
    funnel.inRadius = inRadius.length;
    // Drop places that sit nearer another allowlisted city's centre; that
    // city's own run picks them up. Most notable first (sitelinks), so the
    // per-city cap keeps the landmarks; distance breaks ties.
    const ranked = inRadius
      .filter((p) => {
        const owner = owningCity(p, circles);
        return !owner || owner.name === spec.name;
      })
      .sort((a, b) => b.sitelinks - a.sitelinks || a.dist - b.dist);
    funnel.nearerOtherCity = inRadius.length - ranked.length;

    const seen = new Set<string>();
    const picked: typeof ranked = [];
    for (const p of ranked) {
      if (spec.wikidataId && p.qid === spec.wikidataId) continue;
      if (p.name.toLowerCase() === spec.name.toLowerCase()) continue;
      if (seen.has(p.qid) || seen.has(p.name.toLowerCase())) continue;
      seen.add(p.qid);
      seen.add(p.name.toLowerCase());
      picked.push(p);
      if (picked.length >= cap) break;
    }
    funnel.picked = picked.length;

    const needWiki = picked.filter((p) => !opts.skipWikipedia && !alreadyEnriched.has(p.qid));
    if (needWiki.length > 0) {
      await fetchWikipediaSummaries(needWiki.map((p) => p.wikipediaUrl || p.name));
      saveWikipediaCache();
    }

    for (const p of picked) {
      try {
        if (alreadyEnriched.has(p.qid)) {
          // No Wikipedia call needed; only fix the city (enriched earlier under
          // an overlapping neighbour) and backfill/refresh importance.
          const existing = existingByQid.get(p.qid);
          const category = categoryFromClassIds(p.classIds);
          const moveCity = Boolean(existing && existing.cityId !== city.id);
          const changed =
            moveCity ||
            Boolean(existing && (existing.importance !== p.sitelinks || existing.category !== category));
          if (existing && changed) {
            if (!opts.dryRun) {
              await db
                .update(places)
                .set({ cityId: city.id, importance: p.sitelinks, category, updatedAt: new Date() })
                .where(eq(places.id, existing.id));
              existing.cityId = city.id;
              existing.importance = p.sitelinks;
              existing.category = category;
            }
            if (moveCity) console.log(`[ingest] reassigned ${p.name} to ${spec.name} (nearest city)`);
            stats.record('updated');
          } else {
            stats.record('skipped');
          }
          funnel.kept += 1;
          continue;
        }

        let brief: string | null = null;
        let wikiUrl = p.wikipediaUrl ?? null;
        let thumb = p.imageUrl ?? null;

        if (!opts.skipWikipedia) {
          const title = p.wikipediaUrl || p.name;
          const summary = lookupWikipediaSummary(title);
          if (!summary) {
            // Not in the cache = the batch failed (429/timeout). Failed batches
            // are never cached, so the next run retries exactly these.
            funnel.enrichFailed += 1;
            retry.push({ qid: p.qid, name: p.name, city: spec.name, title });
            stats.record('failed');
            continue;
          }
          if (summary.extract) brief = clipBrief(summary.extract);
          if (summary.url) wikiUrl = summary.url;
          if (summary.thumbnail) thumb = thumb ?? summary.thumbnail;
        }

        if (!brief) {
          // Wikipedia answered but has no usable intro: skipped by design.
          funnel.noArticle += 1;
          stats.record('skipped');
          continue;
        }

        const action = await upsertPlace(opts.dryRun, {
          cityId: city.id,
          name: p.name,
          category: categoryFromClassIds(p.classIds),
          lat: fmtCoord(p.lat),
          lng: fmtCoord(p.lng),
          historyBrief: brief,
          images: mergeImages(thumb, p.imageUrl),
          wikipediaUrl: wikiUrl,
          importance: p.sitelinks,
          externalId: p.qid,
          source: 'wikidata+wikipedia',
        });
        stats.record(action);
        funnel.kept += 1;
        alreadyEnriched.add(p.qid);
      } catch (err) {
        // drizzle wraps the driver error; the cause has the actual Postgres message.
        const cause = err instanceof Error && err.cause ? ` (cause: ${String(err.cause)})` : '';
        console.warn(`[ingest] place failed ${p.name}: ${String(err).split('\n')[0]}${cause}`);
        stats.record('failed');
      }
    }
  }

  for (const f of funnels) {
    console.log(
      `[ingest] quality ${f.city}: discovered=${f.discovered} inRadius=${f.inRadius} ` +
        `nearerOtherCity=${f.nearerOtherCity} picked=${f.picked} noArticle=${f.noArticle} ` +
        `enrichFailed=${f.enrichFailed} kept=${f.kept} (${pct(f.kept, f.picked)} of picked)`
    );
  }
  const totals = funnels.reduce(
    (t, f) => ({
      discovered: t.discovered + f.discovered,
      picked: t.picked + f.picked,
      kept: t.kept + f.kept,
    }),
    { discovered: 0, picked: 0, kept: 0 }
  );
  console.log(
    `[ingest] quality overall: kept ${totals.kept}/${totals.picked} picked (${pct(totals.kept, totals.picked)}), ` +
      `${totals.discovered} discovered across ${funnels.length} cities`
  );
  if (retry.length) {
    console.warn(
      `[ingest] ${retry.length} places failed Wikipedia enrichment; re-run the places job to retry them ` +
        '(listed in .cache/ingest-places-report.json)'
    );
  }
  try {
    fs.mkdirSync(path.dirname(reportFile()), { recursive: true });
    fs.writeFileSync(
      reportFile(),
      JSON.stringify({ at: new Date().toISOString(), dryRun: opts.dryRun, totals, funnels, retry }, null, 2)
    );
  } catch (err) {
    console.warn(`[ingest] could not write places report: ${String(err)}`);
  }

  stats.print('places');
  return stats;
}
