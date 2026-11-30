/**
 * Pure helpers for catalog grounding: compact place rows for prompts and
 * name matching between LLM output and catalog rows. No DB imports here so
 * the logic can be unit-tested without DATABASE_URL.
 */

export interface CatalogPlace {
  /** Short prompt handle (P1, P2, …) — LLMs copy these far better than UUIDs. */
  ref: string;
  id: string;
  name: string;
  category: string | null;
  city: string | null;
  cityId: string | null;
  brief: string;
  lat: number | null;
  lng: number | null;
  rating: number | null;
}

const STOP_WORDS = /\b(the|of|at|in|and|sri|shri|shree)\b/g;

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(STOP_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Containment is only trusted when the shorter side is specific enough. */
function specificEnough(normalized: string): boolean {
  return normalized.split(' ').length >= 2 || normalized.length >= 7;
}

/**
 * Best catalog row for a free-text place name: exact normalized match first,
 * then the longest containment match. Equally strong matches are ambiguous.
 */
export function matchCatalogPlace(
  name: string,
  catalog: CatalogPlace[]
): CatalogPlace | null {
  const target = normalizeName(name);
  if (!target) return null;

  let best: CatalogPlace | null = null;
  let bestScore = 0;
  let ambiguous = false;
  for (const place of catalog) {
    const candidate = normalizeName(place.name);
    const shorter = candidate.length <= target.length ? candidate : target;
    const longer = shorter === candidate ? target : candidate;
    const score = candidate === target
      ? Infinity
      : specificEnough(shorter) && ` ${longer} `.includes(` ${shorter} `) ? shorter.length : 0;
    if (score > bestScore) {
      best = place;
      bestScore = score;
      ambiguous = false;
    } else if (score === bestScore && best && place.id !== best.id) {
      ambiguous = true;
    }
  }
  return ambiguous ? null : best;
}

/** First sentence(s) of a brief, cut to `max` chars on a word boundary. */
export function truncateBrief(text: string | null | undefined, max = 160): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastStop = cut.lastIndexOf('. ');
  if (lastStop > max * 0.5) return cut.slice(0, lastStop + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max)}…`;
}

/** One line per place for agent prompts: `P3 | Hawa Mahal | heritage | Jaipur | brief`. */
export function catalogPromptLines(catalog: CatalogPlace[]): string {
  return catalog
    .map((p) =>
      [p.ref, p.name, p.category ?? 'other', p.city ?? '', p.brief].join(' | ')
    )
    .join('\n');
}

/** Split "Jaipur, Udaipur & Jodhpur" style destinations into lookup tokens. */
/**
 * Old or alternate names → allowlisted catalog city names (content/cities.json).
 * Without these, "Mysore" or "Bombay" resolved to no catalog city and the
 * planner fell back to ungrounded output.
 */
const CITY_ALIASES: Record<string, string> = {
  bombay: 'Mumbai',
  calcutta: 'Kolkata',
  madras: 'Chennai',
  bangalore: 'Bengaluru',
  mysore: 'Mysuru',
  banaras: 'Varanasi',
  benares: 'Varanasi',
  kashi: 'Varanasi',
  allahabad: 'Prayagraj',
  cochin: 'Kochi',
  trivandrum: 'Thiruvananthapuram',
  pondicherry: 'Puducherry',
  pondy: 'Puducherry',
  simla: 'Shimla',
  panjim: 'Panaji',
  'old goa': 'Panaji',
  vizag: 'Visakhapatnam',
  alleppey: 'Alappuzha',
  coorg: 'Madikeri',
  kodagu: 'Madikeri',
  bodhgaya: 'Bodh Gaya',
  udhagamandalam: 'Ooty',
  mamallapuram: 'Mahabalipuram',
  tanjore: 'Thanjavur',
  'old delhi': 'New Delhi',
  'fatehpur sikri': 'Agra',
  ajanta: 'Aurangabad',
  ellora: 'Aurangabad',
  bhubaneshwar: 'Bhubaneswar',
  kashmir: 'Srinagar',
  dharamsala: 'Dharamshala',
  mcleodganj: 'Dharamshala',
};

/** Catalog city names whose alias appears as a whole word in the text. */
export function aliasCities(text: string): string[] {
  const hay = ` ${text.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ')} `;
  const out = new Set<string>();
  for (const [alias, city] of Object.entries(CITY_ALIASES)) {
    if (hay.includes(` ${alias} `)) out.add(city);
  }
  return [...out];
}

export function destinationTokens(destination: string): string[] {
  const parts = destination
    .split(/,|&|\+|\/|→|->|\band\b|\bto\b/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && !/^india$/i.test(p));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of [destination.trim(), ...parts]) {
    const key = part.toLowerCase();
    if (!part || seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }
  return out;
}
