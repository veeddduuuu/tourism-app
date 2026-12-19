import { createHash } from 'node:crypto';
import type {
  AskBharatAnswer,
  AskBharatCategory,
  AskBharatLocalityCoverage,
  AskBharatRequest,
  AskBharatSuggestion,
  AskBharatSuggestionsResponse,
} from '@aaroh/shared';
import { culturalPassages, CulturalPassage } from '../content/askBharat';
import { reviewedPassageHashes } from '../content/askBharatReview';

export const corpusVersion = 'jaipur-pune-en-2026-12-19-v2';

export function passageHash(passage: CulturalPassage): string {
  return createHash('sha256').update(JSON.stringify(passage)).digest('hex');
}

const sourceUrls = new Set([
  'https://www.incredibleindia.gov.in/en/festivals-and-events/rajasthan/jaipur-teej-festival-2026',
  'https://ich.unesco.org/en/RL/kalbelia-folk-songs-and-dances-of-rajasthan-00340?lang=en',
  'https://www.incredibleindia.gov.in/en/maharashtra/pune/shaniwar-wada',
  'https://www.incredibleindia.gov.in/en/festivals-and-events/maharashtra/ganesh-chaturthi',
  'https://maharashtratourism.gov.in/districts/pune/',
]);

type Locality = 'rajasthan' | 'maharashtra';

interface TopicMetadata {
  locality: Locality;
  category: AskBharatCategory;
  tips: string[];
  followUps: string[];
}

type TopicFacetKey =
  | 'teej:meaning'
  | 'teej:date-2026'
  | 'kalbelia:meaning'
  | 'shaniwar-wada:history'
  | 'ganeshotsav:customs'
  | 'misal-pav:food';

const topicMeta: Record<TopicFacetKey, TopicMetadata> = {
  'teej:meaning': {
    locality: 'rajasthan',
    category: 'local_customs',
    tips: [
      'Check local procession routes and timings in old Jaipur with Rajasthan Tourism or the organiser before heading out.',
      'Ask before photographing individuals during festive gatherings or rituals.',
    ],
    followUps: [
      'When was Teej in Jaipur in 2026?',
      'Why is Kalbelia important in Rajasthan?',
    ],
  },
  'teej:date-2026': {
    locality: 'rajasthan',
    category: 'festival_dates',
    tips: [
      'These 2026 entries are historical listings with conflicting dates; confirm current dates with Rajasthan Tourism or local organisers.',
    ],
    followUps: [
      'Why does Teej matter in Jaipur?',
      'What is Kalbelia?',
    ],
  },
  'kalbelia:meaning': {
    locality: 'rajasthan',
    category: 'local_customs',
    tips: [
      'Look for performances hosted by recognised cultural centres or community troupes rather than unverified touts.',
      'Listen for the mythological storytelling in the songs alongside the dance movements.',
    ],
    followUps: [
      'Why does Teej matter in Jaipur?',
      'When was Teej in Jaipur in 2026?',
    ],
  },
  'shaniwar-wada:history': {
    locality: 'maharashtra',
    category: 'historical_context',
    tips: [
      'Focus on the surviving outer fortifications, carved teak gates, and foundations, as the seven-storied palace interior was lost in the 1828 fire.',
      'Verify current Archaeological Survey of India (ASI) opening hours and entry fees locally before visiting.',
    ],
    followUps: [
      'What are the customs of Ganeshotsav in Pune?',
      'What is Misal Pav in Pune?',
    ],
  },
  'ganeshotsav:customs': {
    locality: 'maharashtra',
    category: 'local_customs',
    tips: [
      'Expect large crowds and road diversions around central Pune mandals such as Kasba Ganpati during the 10-day festival and on Anant Chaturdashi visarjan.',
      'Dress modestly when visiting pandals and check local advisories before evening aarti.',
    ],
    followUps: [
      'What is the history of Shaniwar Wada in Pune?',
      'What is Misal Pav in Pune?',
    ],
  },
  'misal-pav:food': {
    locality: 'maharashtra',
    category: 'food',
    tips: [
      'Misal Pav is typically served with spicy curry and crunchy farsan—ask for mild or medium spice if you prefer less heat.',
      'Confirm ingredients locally if you have gluten, nut, or spice sensitivities.',
    ],
    followUps: [
      'What is the history of Shaniwar Wada in Pune?',
      'Why does Ganeshotsav matter in Pune?',
    ],
  },
};

const localityCatalog: Record<Locality, AskBharatLocalityCoverage> = {
  rajasthan: {
    city: 'Jaipur',
    state: 'Rajasthan',
    categories: ['local_customs', 'festival_dates'],
    suggestions: [
      { question: 'Why does Teej matter in Jaipur?', city: 'Jaipur', place: 'Teej', category: 'local_customs' },
      { question: 'What is Kalbelia?', city: 'Jaipur', place: 'Kalbelia', category: 'local_customs' },
      { question: 'When was Teej in Jaipur in 2026?', city: 'Jaipur', place: 'Teej', category: 'festival_dates' },
    ],
  },
  maharashtra: {
    city: 'Pune',
    state: 'Maharashtra',
    categories: ['historical_context', 'local_customs', 'food'],
    suggestions: [
      { question: 'What is the history of Shaniwar Wada in Pune?', city: 'Pune', place: 'Shaniwar Wada', category: 'historical_context' },
      { question: 'Why does Ganeshotsav matter in Pune?', city: 'Pune', place: 'Ganeshotsav', category: 'local_customs' },
      { question: 'What is Misal Pav in Pune?', city: 'Pune', place: 'Misal Pav', category: 'food' },
    ],
  },
};

function resolveLocality(city: string): Locality | null {
  const normalized = city.trim().toLowerCase();
  if (/^(jaipur|rajasthan)$/.test(normalized)) return 'rajasthan';
  if (/^(pune|maharashtra)$/.test(normalized)) return 'maharashtra';
  return null;
}

export function getAskBharatSuggestions(city?: string): AskBharatSuggestionsResponse {
  const locality = city ? resolveLocality(city) : null;
  const localities = Object.values(localityCatalog);
  const suggestions = locality
    ? localityCatalog[locality].suggestions
    : localities.flatMap(entry => entry.suggestions);
  return { corpusVersion, localities, suggestions };
}

/** Exact reviewed records are the trust boundary, not instruction-keyword filtering.
 * Changes to ANY source/claim/explanation require another review and hash update.
 */
export function reviewedOnly(passages: CulturalPassage[]): CulturalPassage[] {
  return passages.filter(p => sourceUrls.has(p.source.url) && reviewedPassageHashes[p.id] === passageHash(p));
}

function retrieve(
  question: string,
  locality: Locality,
  place?: string
): { topic: CulturalPassage['topic']; facet: CulturalPassage['facet']; key: TopicFacetKey } | null {
  // Closed question grammar intentionally trades recall for safe abstention.
  // Match the WHOLE request: a known topic embedded in an unsupported request is insufficient.
  const q = question.trim().toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ');
  const placeClean = place?.trim() ?? '';

  if (locality === 'rajasthan') {
    const topic = '(teej(?: festival)?|kalbelia(?: folk)?(?: songs and dances| dance)?|kalbeliya(?: dance)?)';
    const location = '(?: in (?:jaipur|rajasthan))?';
    const meaning = [
      `^why (?:is|does) ${topic}${location} (?:important|matter|significant)$`,
      `^why (?:is|does) ${topic} (?:important|matter|significant)${location}$`,
      `^what is (?:the (?:cultural )?(?:significance|importance|meaning) of )?${topic}${location}$`,
      `^(?:tell me about|explain) ${topic}${location}$`,
    ];
    if (meaning.some(pattern => new RegExp(pattern).test(q))) {
      return /kalbeli[ay]/.test(q)
        ? { topic: 'kalbelia', facet: 'meaning', key: 'kalbelia:meaning' }
        : { topic: 'teej', facet: 'meaning', key: 'teej:meaning' };
    }
    if (/^(?:when (?:was|is) (?:the )?teej(?: festival)?(?: in jaipur)?(?: in)? 2026|what (?:were|are) the (?:jaipur )?teej(?: festival)? dates(?: in| for)? 2026)$/.test(q)) {
      return { topic: 'teej', facet: 'date-2026', key: 'teej:date-2026' };
    }
    // A named current place can resolve "this tradition", without inventing a tradition for a monument.
    if (/^why does this tradition matter$/.test(q) && /^(teej|kalbelia|kalbeliya)$/i.test(placeClean)) {
      return /^teej$/i.test(placeClean)
        ? { topic: 'teej', facet: 'meaning', key: 'teej:meaning' }
        : { topic: 'kalbelia', facet: 'meaning', key: 'kalbelia:meaning' };
    }
    return null;
  }

  // Pune / Maharashtra reviewed grammar
  const location = '(?: in (?:pune|maharashtra))?';
  const shaniwar = '(?:shaniwar wada|shaniwarwada)';
  const shaniwarPatterns = [
    `^what is (?:the (?:history|historical context|significance|importance) of )?${shaniwar}${location}$`,
    `^why (?:is|does) ${shaniwar}${location} (?:important|matter|significant)$`,
    `^why (?:is|does) ${shaniwar} (?:important|matter|significant)${location}$`,
    `^(?:tell me about|explain) ${shaniwar}${location}$`,
  ];
  if (shaniwarPatterns.some(pattern => new RegExp(pattern).test(q))) {
    return { topic: 'shaniwar-wada', facet: 'history', key: 'shaniwar-wada:history' };
  }
  if (/^(?:why does this place matter|what is the history of this place|tell me about this place)$/.test(q) && /^(shaniwar wada|shaniwarwada)$/i.test(placeClean)) {
    return { topic: 'shaniwar-wada', facet: 'history', key: 'shaniwar-wada:history' };
  }

  const ganesh = '(?:ganeshotsav|ganesh chaturthi|ganesh utsav|kasba ganpati)';
  const ganeshPatterns = [
    `^what is (?:the (?:cultural )?(?:significance|importance|meaning|history) of )?${ganesh}${location}$`,
    `^what are (?:the )?(?:local )?(?:customs|traditions) of ${ganesh}${location}$`,
    `^why (?:is|does) ${ganesh}${location} (?:important|matter|significant)$`,
    `^why (?:is|does) ${ganesh} (?:important|matter|significant)${location}$`,
    `^(?:tell me about|explain) ${ganesh}${location}$`,
  ];
  if (ganeshPatterns.some(pattern => new RegExp(pattern).test(q))) {
    return { topic: 'ganeshotsav', facet: 'customs', key: 'ganeshotsav:customs' };
  }
  if (/^why does this tradition matter$/.test(q) && /^(ganeshotsav|ganesh chaturthi|ganesh utsav|kasba ganpati)$/i.test(placeClean)) {
    return { topic: 'ganeshotsav', facet: 'customs', key: 'ganeshotsav:customs' };
  }

  const misal = '(?:misal pav|misal)';
  const misalPatterns = [
    `^what is ${misal}${location}$`,
    `^(?:tell me about|explain) ${misal}${location}$`,
    `^why is ${misal}${location} (?:famous|popular|important|significant)$`,
    `^what (?:local )?food is pune known for$`,
    `^what (?:local )?food should i try in pune$`,
  ];
  if (misalPatterns.some(pattern => new RegExp(pattern).test(q))) {
    return { topic: 'misal-pav', facet: 'food', key: 'misal-pav:food' };
  }
  if (/^(?:what is this dish|tell me about this dish)$/.test(q) && /^(misal pav|misal)$/i.test(placeClean)) {
    return { topic: 'misal-pav', facet: 'food', key: 'misal-pav:food' };
  }

  return null;
}

export function askBharat(input: AskBharatRequest, passages = culturalPassages): AskBharatAnswer {
  const locality = resolveLocality(input.city);
  const suggestedQuestions: AskBharatSuggestion[] = locality
    ? localityCatalog[locality].suggestions
    : Object.values(localityCatalog).flatMap(entry => entry.suggestions);

  const base: AskBharatAnswer = {
    status: 'unknown',
    provenance: 'unsupported',
    message: locality === 'maharashtra'
      ? 'The reviewed catalog does not contain an answer to this question. Try asking about Shaniwar Wada, Ganeshotsav, or Misal Pav in Pune, or switch to Sthanik Gyaan (AI guide) for place-specific help.'
      : 'The reviewed catalog does not contain an answer to this question. Try asking why Teej or Kalbelia matters, or what it is.',
    question: input.question,
    context: {
      city: input.city,
      ...(input.place ? { place: input.place } : {}),
      ...(input.date ? { date: input.date } : {}),
    },
    language: 'en',
    corpusVersion,
    facts: [],
    explanation: null,
    suggestedQuestions,
    citations: [],
  };

  if (input.language && input.language !== 'en') {
    return {
      ...base,
      status: 'unsupported_language',
      provenance: 'unsupported',
      message: 'Ask Bharat supports English only. English–Hindi answers require actual pair verification before release.',
    };
  }

  if (!locality) {
    return {
      ...base,
      message: 'Reviewed sources currently cover Jaipur/Rajasthan and Pune/Maharashtra. The reviewed catalog has no answer for the selected city; you can still ask Sthanik Gyaan (AI guide) for place-specific context.',
    };
  }

  const intent = retrieve(input.question, locality, input.place);
  if (!intent) return base;

  const selected = reviewedOnly(passages).filter(p => p.topic === intent.topic && p.facet === intent.facet);
  if (!selected.length) return base;

  const values = new Map<string, Set<string>>();
  for (const p of selected) for (const claim of p.claims) {
    const group = values.get(claim.key) ?? new Set<string>();
    group.add(claim.value);
    values.set(claim.key, group);
  }
  const conflict = [...values.values()].some(group => group.size > 1);
  const meta = topicMeta[intent.key];

  return {
    ...base,
    status: conflict ? 'conflict' : 'answered',
    provenance: conflict ? 'conflict' : 'reviewed_catalog',
    category: meta.category,
    message: conflict
      ? 'The reviewed source gives conflicting accounts. I cannot choose a definitive answer. These are historical 2026 listings, not a current event schedule; confirm dates with the organiser.'
      : 'Here is what the reviewed sources support.',
    facts: selected.flatMap(p => p.claims.map(claim => ({ text: claim.text, citationIds: [p.id] }))),
    explanation: conflict ? null : selected.map(p => p.explanation).filter(Boolean).join(' ') || null,
    tips: meta.tips,
    followUps: meta.followUps,
    citations: selected.map(p => ({ id: p.id, ...p.source })),
  };
}
