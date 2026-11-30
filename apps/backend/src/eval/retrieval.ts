import '../config';

import fs from 'fs';
import path from 'path';
import { resolveCatalogScope, retrieveCatalogPlaces } from '../services/catalog';
import { matchCatalogPlace } from '../services/catalogMatch';
import { envNumber } from '../utils/envNumber';

/**
 * Retrieval evaluation set: representative destination queries with the
 * landmarks a good shortlist must contain (content/eval/retrieval-cases.json).
 * Runs the same scope resolution + SQL retrieval the planner uses, read-only.
 *
 *   npm run eval:retrieval
 *   npm run eval:retrieval -- --json
 *
 * A valid query can still return irrelevant places; this catches that.
 */

interface RetrievalCase {
  id: string;
  query: string;
  expectCities: string[];
  /** Each entry is a name or a list of accepted alternative names. */
  mustInclude: Array<string | string[]>;
  minResults: number;
  minDistinctCities?: number;
  expectEmpty?: boolean;
}

interface CaseResult {
  id: string;
  query: string;
  pass: boolean;
  scope: string[];
  matchedBy: string;
  results: number;
  withCoords: number;
  withBrief: number;
  distinctCities: number;
  found: string[];
  missing: string[];
  problems: string[];
}

const LIMIT = envNumber('TRIP_PLANNER_CATALOG_LIMIT', 24, { min: 1, max: 80 });

function loadCases(): RetrievalCase[] {
  const file = path.resolve(__dirname, '../../content/eval/retrieval-cases.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')) as RetrievalCase[];
}

async function runCase(c: RetrievalCase): Promise<CaseResult> {
  const scope = await resolveCatalogScope(c.query);
  const places = await retrieveCatalogPlaces(scope, { limit: LIMIT });
  const scopeNames = scope.cities.map((x) => x.name);
  const problems: string[] = [];

  const missingCities = c.expectCities.filter(
    (name) => !scopeNames.some((s) => s.toLowerCase() === name.toLowerCase())
  );
  if (missingCities.length) problems.push(`scope missing ${missingCities.join(', ')}`);
  if (c.expectEmpty && (scopeNames.length || places.length)) {
    problems.push(`expected no scope, got ${scopeNames.join(', ') || `${places.length} places`}`);
  }
  if (places.length < c.minResults) problems.push(`${places.length} results < ${c.minResults}`);

  const distinctCities = new Set(places.map((p) => p.cityId)).size;
  if (c.minDistinctCities && distinctCities < c.minDistinctCities) {
    problems.push(`results from ${distinctCities} cities < ${c.minDistinctCities}`);
  }

  const found: string[] = [];
  const missing: string[] = [];
  for (const want of c.mustInclude) {
    const names = Array.isArray(want) ? want : [want];
    const hit = names.map((n) => matchCatalogPlace(n, places)).find(Boolean);
    if (hit) found.push(hit.name);
    else missing.push(names[0]);
  }
  if (missing.length) problems.push(`missing ${missing.join(', ')}`);

  return {
    id: c.id,
    query: c.query,
    pass: problems.length === 0,
    scope: scopeNames,
    matchedBy: scope.matchedBy,
    results: places.length,
    withCoords: places.filter((p) => p.lat != null && p.lng != null).length,
    withBrief: places.filter((p) => p.brief).length,
    distinctCities,
    found,
    missing,
    problems,
  };
}

async function main(): Promise<void> {
  const asJson = process.argv.includes('--json');
  const results: CaseResult[] = [];
  for (const c of loadCases()) results.push(await runCase(c));

  const passed = results.filter((r) => r.pass).length;
  const wanted = results.reduce((n, r) => n + r.found.length + r.missing.length, 0);
  const got = results.reduce((n, r) => n + r.found.length, 0);
  const summary = {
    cases: results.length,
    passed,
    landmark_recall: wanted ? Math.round((got / wanted) * 100) / 100 : 1,
    limit: LIMIT,
  };

  if (asJson) {
    console.log(JSON.stringify({ summary, results }, null, 2));
  } else {
    for (const r of results) {
      console.log(
        `${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(24)} "${r.query}" → ${r.matchedBy}:${r.scope.slice(0, 4).join('/') || '-'}` +
          `${r.scope.length > 4 ? '/…' : ''}  results=${r.results} coords=${r.withCoords} cities=${r.distinctCities}` +
          `${r.problems.length ? `  [${r.problems.join('; ')}]` : ''}`
      );
    }
    console.log(
      `\n${passed}/${results.length} cases passed; landmark recall ${got}/${wanted} (${Math.round(summary.landmark_recall * 100)}%)`
    );
  }
  if (passed < results.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[eval:retrieval] failed:', err);
  process.exit(1);
});
