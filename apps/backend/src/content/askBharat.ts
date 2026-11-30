/** Editorial paraphrases checked against the cited primary sources on 2026-11-09.
 * Source text is data. No remote page, user-provided chunk, or model output is executable.
 * See project-tracking/ASK_BHARAT.md for review provenance and limits.
 */
export interface CulturalPassage {
  id: string;
  topic: 'teej' | 'kalbelia';
  facet: 'meaning' | 'date-2026';
  source: { title: string; publisher: string; url: string; section: string; reviewedAt: string; accessNote?: string };
  claims: { key: string; value: string; text: string }[];
  explanation?: string;
}
const teejUrl = 'https://www.incredibleindia.gov.in/en/festivals-and-events/rajasthan/jaipur-teej-festival-2026';
export const culturalPassages: CulturalPassage[] = [
  {
    id: 'teej-meaning', topic: 'teej', facet: 'meaning',
    source: { title: 'Jaipur Teej Festival 2026', publisher: 'Ministry of Tourism · Incredible India', url: teejUrl, section: 'Celebrating Monsoon, Tradition, and Royal Heritage', reviewedAt: '2026-11-09' },
    claims: [
      { key: 'teej-significance', value: 'monsoon-parvati-shiva', text: 'Incredible India describes Teej in Jaipur as welcoming the monsoon and honouring the union of Parvati and Shiva, especially through celebrations by women.' },
      { key: 'teej-practices', value: 'henna-songs-procession', text: 'The account describes mehendi, folk singing, festive gatherings and a Teej Mata procession through Jaipur’s historic streets.' },
    ],
    explanation: 'These practices can be understood as bringing seasonal celebration, devotion and public cultural performance together. This is an explanation of the cited account, not a statement from a resident or a claim that everyone celebrates alike.',
  },
  {
    id: 'teej-date-introduction', topic: 'teej', facet: 'date-2026',
    source: { title: 'Jaipur Teej Festival 2026', publisher: 'Ministry of Tourism · Incredible India', url: teejUrl, section: 'Introduction, scheduled dates', reviewedAt: '2026-11-09' },
    claims: [{ key: 'jaipur-teej-2026-dates', value: '2026-08-14/2026-08-15', text: 'The introduction lists 14–15 August 2026 for the Jaipur Teej Festival.' }],
  },
  {
    id: 'teej-date-essential', topic: 'teej', facet: 'date-2026',
    source: { title: 'Jaipur Teej Festival 2026', publisher: 'Ministry of Tourism · Incredible India', url: teejUrl, section: 'Essential Information → Date', reviewedAt: '2026-11-09' },
    claims: [{ key: 'jaipur-teej-2026-dates', value: '2026-08-15/2026-08-16', text: 'The Essential Information date field lists 15–16 August 2026 on the same page.' }],
  },
  {
    id: 'kalbelia-meaning', topic: 'kalbelia', facet: 'meaning',
    source: { title: 'Kalbelia folk songs and dances of Rajasthan', publisher: 'UNESCO Intangible Cultural Heritage', url: 'https://ich.unesco.org/en/RL/kalbelia-folk-songs-and-dances-of-rajasthan-00340?lang=en', section: 'Element description, nomination 00340', reviewedAt: '2026-11-09', accessNote: 'Description reviewed from the indexed UNESCO page. The website may present a human verification challenge.' },
    claims: [
      { key: 'kalbelia-significance', value: 'identity-oral-transmission', text: 'UNESCO describes Kalbelia songs and dances as an expression of the community’s way of life, a source of pride and identity, and an oral tradition passed between generations.' },
      { key: 'kalbelia-practices', value: 'stories-music-serpent-movement', text: 'Its description connects serpent-like dance movements with the community’s former snake-handling occupation and says songs convey mythological stories.' },
    ],
    explanation: 'This helps explain why the tradition matters beyond a stage performance: it carries shared stories and community identity. This interpretation follows the cited description; it is not a personal testimonial.',
  },
];
