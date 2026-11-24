import { createHash } from 'crypto';
import {
  matchCatalogPlace,
  normalizeName,
  truncateBrief,
  type CatalogPlace,
} from './catalogMatch';
import type { StoryContext } from './catalog';
import { envNumber } from '../utils/envNumber';

/** Pure helpers for catalog-grounded stories (Spec 02). */

export interface StorySource {
  type: 'place' | 'history';
  id: string;
  title: string;
}

export interface RawGroundedStory {
  title?: unknown;
  monument?: unknown;
  narration?: unknown;
  sources?: unknown;
}

export interface GroundedStory {
  title: string;
  monument: string;
  narration: string;
  sources: StorySource[];
}

/**
 * Minimum retrieved rows (places with a usable brief + history entries) before
 * a story is generated as grounded. One short brief is not enough to narrate
 * from without the model filling gaps, so the default is 2.
 */
export const STORY_MIN_EVIDENCE = envNumber('STORY_MIN_EVIDENCE', 2, { min: 1, max: 12 });

export function storyEvidenceCount(ctx: StoryContext | null): number {
  return ctx ? ctx.places.length + ctx.history.length : 0;
}

export function hasStoryMaterial(
  ctx: StoryContext | null,
  min: number = STORY_MIN_EVIDENCE
): ctx is StoryContext {
  return storyEvidenceCount(ctx) >= min;
}

/** User-facing notice for a story that could not be grounded. */
export function storyFallbackNotice(evidence: number): string {
  const why =
    evidence === 0
      ? 'Aaroh has no catalog entries for this place yet'
      : `Aaroh has only ${evidence} catalog entr${evidence === 1 ? 'y' : 'ies'} for this place, ` +
        'not enough to ground a story';
  return `${why}, so this story is AI-imagined and may contain inaccuracies.`;
}

/** Build a story context from rows the place hub has already loaded. */
export function storyContextFromRows(
  placeRows: Array<{
    id: string;
    name: string;
    cityName: string | null;
    historyBrief: string | null;
  }>,
  historyRows: Array<{
    id: string;
    eventTitle: string;
    year: number | null;
    era: string | null;
    description: string | null;
    placeName: string | null;
  }>
): StoryContext {
  const withBrief = placeRows
    .filter((p) => (p.historyBrief ?? '').trim().length >= 40)
    .slice(0, 6);
  const history = historyRows.slice(0, 6);
  const hash = createHash('sha1');
  for (const p of withBrief) hash.update(`${p.id}:${p.historyBrief?.length ?? 0};`);
  for (const h of history) hash.update(`${h.id}:${h.description?.length ?? 0};`);
  return {
    places: withBrief.map((p, i) => ({
      ref: `P${i + 1}`,
      id: p.id,
      name: p.name,
      city: p.cityName,
      brief: truncateBrief(p.historyBrief, 320),
    })),
    history: history.map((h, i) => ({
      ref: `H${i + 1}`,
      id: h.id,
      title: h.eventTitle,
      year: h.year,
      era: h.era,
      description: truncateBrief(h.description, 240),
      placeName: h.placeName,
    })),
    version: withBrief.length || history.length ? hash.digest('hex').slice(0, 10) : 'empty',
  };
}

export function storyFactsBlock(ctx: StoryContext): string {
  const lines: string[] = [];
  if (ctx.places.length) {
    lines.push('PLACES (ref | name | city | brief):');
    for (const p of ctx.places) {
      lines.push(`${p.ref} | ${p.name} | ${p.city ?? ''} | ${p.brief}`);
    }
  }
  if (ctx.history.length) {
    lines.push('HISTORY (ref | when | title | place | description):');
    for (const h of ctx.history) {
      const when = h.year != null ? String(h.year) : h.era ?? '';
      lines.push(
        `${h.ref} | ${when} | ${h.title} | ${h.placeName ?? ''} | ${h.description}`
      );
    }
  }
  return lines.join('\n');
}

const asText = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/**
 * Enforce the grounding contract on model output: monument must be a catalog
 * place when the catalog has places, and sources must point at retrieved rows.
 * Throws when the core fields are missing.
 */
export function finalizeGroundedStory(
  raw: RawGroundedStory,
  ctx: StoryContext
): GroundedStory {
  const title = asText(raw.title);
  const narration = asText(raw.narration);
  if (!title || !narration) {
    throw new Error('story JSON missing title or narration');
  }

  const asCatalog: CatalogPlace[] = ctx.places.map((p) => ({
    ref: p.ref,
    id: p.id,
    name: p.name,
    category: null,
    city: p.city,
    cityId: null,
    brief: p.brief,
    lat: null,
    lng: null,
    rating: null,
  }));

  let monument = asText(raw.monument);
  if (asCatalog.length) {
    const matched = monument ? matchCatalogPlace(monument, asCatalog) : null;
    const mentioned = asCatalog.find((p) =>
      normalizeName(narration).includes(normalizeName(p.name))
    );
    monument = (matched ?? mentioned ?? asCatalog[0]).name;
  }

  const placeByRef = new Map(ctx.places.map((p) => [p.ref, p]));
  const historyByRef = new Map(ctx.history.map((h) => [h.ref, h]));
  const sources: StorySource[] = [];
  const seen = new Set<string>();
  const addSource = (s: StorySource) => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    sources.push(s);
  };

  const refs = Array.isArray(raw.sources) ? raw.sources : [];
  for (const ref of refs) {
    const key = String(ref).trim().toUpperCase();
    const p = placeByRef.get(key);
    if (p) addSource({ type: 'place', id: p.id, title: p.name });
    const h = historyByRef.get(key);
    if (h) addSource({ type: 'history', id: h.id, title: h.title });
  }
  const monumentPlace = ctx.places.find((p) => p.name === monument);
  if (monumentPlace) {
    addSource({ type: 'place', id: monumentPlace.id, title: monumentPlace.name });
  }

  return { title, monument, narration, sources };
}
