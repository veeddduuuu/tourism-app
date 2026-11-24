import { createHash } from 'node:crypto';
import type { AskBharatAnswer, AskBharatRequest } from '@aaroh/shared';
import { culturalPassages, CulturalPassage } from '../content/askBharat';
import { reviewedPassageHashes } from '../content/askBharatReview';

export const corpusVersion = 'jaipur-rajasthan-en-2026-11-09-v1';
export function passageHash(passage: CulturalPassage): string {
  return createHash('sha256').update(JSON.stringify(passage)).digest('hex');
}
const sourceUrls = new Set([
  'https://www.incredibleindia.gov.in/en/festivals-and-events/rajasthan/jaipur-teej-festival-2026',
  'https://ich.unesco.org/en/RL/kalbelia-folk-songs-and-dances-of-rajasthan-00340?lang=en',
]);
/** Exact reviewed records are the trust boundary, not instruction-keyword filtering.
 * Changes to ANY source/claim/explanation require another review and hash update.
 */
export function reviewedOnly(passages: CulturalPassage[]): CulturalPassage[] {
  return passages.filter(p => sourceUrls.has(p.source.url) && reviewedPassageHashes[p.id] === passageHash(p));
}
function retrieve(question: string, place?: string): { topic: CulturalPassage['topic']; facet: CulturalPassage['facet'] } | null {
  // Closed question grammar intentionally trades recall for safe abstention in this pilot.
  // Match the WHOLE request: a known topic embedded in an unsupported request is insufficient.
  const q = question.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const topic = '(teej(?: festival)?|kalbelia(?: folk)?(?: songs and dances| dance)?|kalbeliya(?: dance)?)';
  const location = '(?: in (?:jaipur|rajasthan))?';
  const meaning = [
    `^why (?:is|does) ${topic}${location} (?:important|matter|significant)$`,
    `^why (?:is|does) ${topic} (?:important|matter|significant)${location}$`,
    `^what is (?:the (?:cultural )?(?:significance|importance|meaning) of )?${topic}${location}$`,
    `^(?:tell me about|explain) ${topic}${location}$`,
  ];
  if (meaning.some(pattern => new RegExp(pattern).test(q))) {
    return { topic: /kalbeli[ay]/.test(q) ? 'kalbelia' : 'teej', facet: 'meaning' };
  }
  if (/^(?:when (?:was|is) (?:the )?teej(?: festival)?(?: in jaipur)?(?: in)? 2026|what (?:were|are) the (?:jaipur )?teej(?: festival)? dates(?: in| for)? 2026)$/.test(q)) {
    return { topic: 'teej', facet: 'date-2026' };
  }
  // A named current place can resolve "this tradition", without inventing a tradition for a monument.
  if (/^why does this tradition matter$/.test(q) && /^(teej|kalbelia|kalbeliya)$/i.test(place?.trim() ?? '')) {
    return { topic: /^teej$/i.test(place!.trim()) ? 'teej' : 'kalbelia', facet: 'meaning' };
  }
  return null;
}
export function askBharat(input: AskBharatRequest, passages = culturalPassages): AskBharatAnswer {
  const base: AskBharatAnswer = {
    status: 'unknown', message: 'The reviewed catalog does not contain an answer to this question. Try asking why Teej or Kalbelia matters, or what it is.',
    question: input.question, context: { city: input.city, ...(input.place ? { place: input.place } : {}) },
    language: 'en', corpusVersion, facts: [], explanation: null, citations: [],
  };
  if (input.language && input.language !== 'en') return { ...base, status: 'unsupported_language', message: 'Ask Bharat supports English only. English–Hindi answers require actual pair verification before release.' };
  if (!/^(jaipur|rajasthan)$/i.test(input.city.trim())) return { ...base, message: 'This pilot covers Jaipur and Rajasthan only. The reviewed catalog has no answer for the selected city.' };
  const intent = retrieve(input.question, input.place);
  if (!intent) return base;
  const selected = reviewedOnly(passages).filter(p => p.topic === intent.topic && p.facet === intent.facet);
  if (!selected.length) return base;
  const values = new Map<string, Set<string>>();
  for (const p of selected) for (const claim of p.claims) {
    const group = values.get(claim.key) ?? new Set<string>();
    group.add(claim.value); values.set(claim.key, group);
  }
  const conflict = [...values.values()].some(group => group.size > 1);
  return {
    ...base, status: conflict ? 'conflict' : 'answered',
    message: conflict ? 'The reviewed source gives conflicting accounts. I cannot choose a definitive answer. These are historical 2026 listings, not a current event schedule; confirm dates with the organiser.' : 'Here is what the reviewed sources support.',
    facts: selected.flatMap(p => p.claims.map(claim => ({ text: claim.text, citationIds: [p.id] }))),
    explanation: conflict ? null : selected.map(p => p.explanation).filter(Boolean).join(' ') || null,
    citations: selected.map(p => ({ id: p.id, ...p.source })),
  };
}
