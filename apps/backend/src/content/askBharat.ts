/** Editorial paraphrases checked against the cited primary sources.
 * Jaipur/Rajasthan passages reviewed on 2026-11-09; Pune/Maharashtra passages reviewed on 2026-12-19.
 * Source text is data. No remote page, user-provided chunk, or model output is executable.
 */
export interface CulturalPassage {
  id: string;
  topic: 'teej' | 'kalbelia' | 'shaniwar-wada' | 'ganeshotsav' | 'misal-pav';
  facet: 'meaning' | 'date-2026' | 'history' | 'customs' | 'food';
  source: { title: string; publisher: string; url: string; section: string; reviewedAt: string; accessNote?: string };
  claims: { key: string; value: string; text: string }[];
  explanation?: string;
}
const teejUrl = 'https://www.incredibleindia.gov.in/en/festivals-and-events/rajasthan/jaipur-teej-festival-2026';
const shaniwarWadaUrl = 'https://www.incredibleindia.gov.in/en/maharashtra/pune/shaniwar-wada';
const ganeshChaturthiUrl = 'https://www.incredibleindia.gov.in/en/festivals-and-events/maharashtra/ganesh-chaturthi';
const puneTourismUrl = 'https://maharashtratourism.gov.in/districts/pune/';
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
  {
    id: 'shaniwar-wada-history', topic: 'shaniwar-wada', facet: 'history',
    source: { title: 'Shaniwar Wada, Pune', publisher: 'Ministry of Tourism · Incredible India', url: shaniwarWadaUrl, section: 'History and Architecture', reviewedAt: '2026-12-19' },
    claims: [
      { key: 'shaniwar-wada-origin', value: '1732-peshwa-bajirao-i', text: 'Incredible India states that Peshwa Baji Rao I built Shaniwar Wada in 1732 as a seven-storied palace and the seat of the Peshwa rulers of the Maratha Empire.' },
      { key: 'shaniwar-wada-surviving', value: '1828-fire-fortifications', text: 'The account notes that a major fire in 1828 destroyed much of the palace, leaving the surviving fortifications, sturdy teak doorways, and intricate carvings in central Pune.' },
    ],
    explanation: 'Shaniwar Wada helps explain Pune’s role as the political centre of the 18th-century Maratha Empire, even though only the outer fortifications and foundations survive today. This interpretation follows the cited source and does not state current visiting hours or ticket fees.',
  },
  {
    id: 'ganeshotsav-maharashtra-customs', topic: 'ganeshotsav', facet: 'customs',
    source: { title: 'Ganesh Chaturthi in Maharashtra', publisher: 'Ministry of Tourism · Incredible India', url: ganeshChaturthiUrl, section: 'Festival Overview and Visarjan Traditions', reviewedAt: '2026-12-19' },
    claims: [
      { key: 'ganeshotsav-overview', value: '10-day-bhadrapada-ganesha', text: 'Incredible India describes Ganesh Chaturthi as a 10-day celebration in the Hindu month of Bhadrapada (August–September) honouring Lord Ganesha with clay idols in homes and public pandals, aarti prayers, and modak sweets.' },
      { key: 'ganeshotsav-visarjan', value: 'anant-chaturdashi-immersion', text: 'The festival culminates on the tenth day (Anant Chaturdashi) with Ganesh Visarjan, a public procession with music, chants of ‘Ganpati Bappa Morya’, and immersion of the idols in water bodies.' },
    ],
    explanation: 'Understanding the progression from home and pandal installation to the tenth-day visarjan highlights both the devotional and community sides of the celebration. This is an explanation of the cited account, not a live event schedule.',
  },
  {
    id: 'ganeshotsav-pune-heritage', topic: 'ganeshotsav', facet: 'customs',
    source: { title: 'Pune District Guide', publisher: 'Directorate of Tourism · Maharashtra Tourism', url: puneTourismUrl, section: 'Culture and Ganeshotsav Heritage', reviewedAt: '2026-12-19' },
    claims: [
      { key: 'ganeshotsav-pune-tilak', value: '1892-public-festival', text: 'Maharashtra Tourism records that in 1892 Bal Gangadhar Tilak initiated the transformation of Ganeshotsav in Pune from a private observance into a public community festival.' },
      { key: 'ganeshotsav-kasba-ganpati', value: 'gram-daivat-lead-procession', text: 'The guide notes that Kasba Ganpati, revered as Pune’s village deity (Gram Daivat) and associated with Jijabai, traditionally leads the city’s Ganesh Utsav processions.' },
    ],
    explanation: 'Pune’s public Ganeshotsav tradition links devotional practice with the city’s 19th-century civic history, centred around historic mandals such as Kasba Ganpati.',
  },
  {
    id: 'pune-misal-pav-food', topic: 'misal-pav', facet: 'food',
    source: { title: 'Pune District Guide', publisher: 'Directorate of Tourism · Maharashtra Tourism', url: puneTourismUrl, section: 'Local Cuisine · Misal Pav', reviewedAt: '2026-12-19' },
    claims: [
      { key: 'pune-misal-pav-dish', value: 'spicy-curry-farsan-pav', text: 'Maharashtra Tourism highlights Misal Pav as a signature Pune dish consisting of a spicy curry topped with crunchy farsan and served with pav (bread).' },
    ],
    explanation: 'Misal Pav is widely recognised as a signature Puneri dish balancing spiced gravy with crisp toppings and soft bread. This summary follows the cited tourism guide and does not endorse specific eateries or prices.',
  },
];
