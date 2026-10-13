import fs from 'fs';
import path from 'path';
import { fetchJson } from './http';

/**
 * Verifies the Wikidata class ids in category.ts against their live English
 * labels (the `// label` comment next to each id). Several ids had drifted to
 * unrelated items before; run this after editing the list.
 *
 *   npm run ingest:check-classes
 */

interface EntitiesResponse {
  entities: Record<string, { labels?: { en?: { value: string } }; missing?: string }>;
}

async function main(): Promise<void> {
  const src = fs.readFileSync(path.resolve(__dirname, 'category.ts'), 'utf8');
  const block = src.split('PLACE_CLASS_QIDS = [')[1]?.split('] as const')[0] ?? '';
  const rows = [...block.matchAll(/'(Q\d+)',\s*\/\/\s*([^\n(]+)/g)].map((m) => ({
    qid: m[1],
    expected: m[2].trim().toLowerCase(),
  }));
  const url =
    'https://www.wikidata.org/w/api.php?action=wbgetentities&props=labels&languages=en&format=json&ids=' +
    rows.map((r) => r.qid).join('|');
  const res = await fetchJson<EntitiesResponse>(url);

  let bad = 0;
  for (const r of rows) {
    const label = res.entities[r.qid]?.labels?.en?.value ?? '(missing)';
    const ok = label.toLowerCase() === r.expected;
    if (!ok) bad += 1;
    console.log(`${ok ? 'ok  ' : 'BAD '} ${r.qid.padEnd(10)} comment="${r.expected}" wikidata="${label}"`);
  }
  console.log(`\n${rows.length - bad}/${rows.length} class ids match their labels`);
  if (bad) process.exit(1);
}

main().catch((err) => {
  console.error('[check-classes] failed:', err);
  process.exit(1);
});
