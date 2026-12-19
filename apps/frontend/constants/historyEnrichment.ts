import type { ImageSourcePropType } from "react-native";
import { CURATED_MEDIA, HISTORIC_TAJ } from "./curatedMedia";

export interface AttributedQuote {
  id: string;
  quote: string;
  speaker: string;
  workOrContext: string;
  yearLabel: string;
  sourceNote: string;
  region?: string;
}

export interface ExplainedTrivia {
  id: string;
  topic: string;
  question: string;
  verdict: string;
  explanation: string;
  source: string;
  region?: string;
}

export interface ArchitecturalSpot {
  id: string;
  title: string;
  whereToLook: string;
  explanation: string;
  diagramNote: string;
  isReconstruction: boolean;
  source: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  years: string;
  role: string;
  generation: number;
  relationToTaj: string;
  architecturalLegacy: string;
  source: string;
}

export interface MapOverlayLayer {
  id: "1648" | "1890" | "2016";
  label: string;
  eraLabel: string;
  summary: string;
  landmarks: Array<{
    id: string;
    name: string;
    detail: string;
    x: number;
    y: number;
    kind: "monument" | "garden" | "river" | "gate" | "bazaar";
  }>;
  reconstructionNotice: string;
  source: string;
}

export interface MonumentQuizQuestion {
  id: string;
  placeId: string;
  placeName: string;
  stateName: string;
  image: ImageSourcePropType;
  photoCredit: string;
  photoLicense: string;
  cluePrimary: string;
  clueSecondary: string;
  options: string[];
  answer: string;
  explanation: string;
  source: string;
}

export interface RelatedWork {
  id: string;
  kind: "literature" | "chronicle" | "film_catalog";
  title: string;
  creatorOrOrigin: string;
  period: string;
  summary: string;
  sourceNote: string;
  route?: "/videos" | "/cinema" | "/monument-time";
  routeParams?: Record<string, string>;
}

export interface TimelineMilestone {
  id: string;
  year: number | null;
  yearLabel: string;
  title: string;
  summary: string;
  source: string;
  placeId?: string;
  isReconstruction?: boolean;
}

export interface CaptionedShortStory {
  id: string;
  title: string;
  region: string;
  era: string;
  placeId?: string;
  image?: ImageSourcePropType;
  imageAlt: string;
  credit?: string;
  license?: string;
  frames: Array<{
    caption: string;
    detail: string;
  }>;
  source: string;
}

export interface PlaceSceneEnrichment {
  placeNames: string[];
  beginningsNote?: string;
  peopleNote?: string;
  turningPointNote?: string;
  transformationNote?: string;
  survivingDetailsNote?: string;
  sourceTitle: string;
  sourceUrl?: string;
}

export const ATTRIBUTED_QUOTES: AttributedQuote[] = [
  {
    id: "quote-tagore-taj",
    quote:
      "You knew, Emperor of India, Shah Jahan, that life, youth, wealth and renown all float away down the stream of time. Your only dream was to preserve forever your heart's sorrow — a teardrop on the cheek of time.",
    speaker: "Rabindranath Tagore",
    workOrContext: "Poem 'Shah Jahan' in Balaka (translated from Bengali)",
    yearLabel: "1916",
    sourceNote: "Translated summary of 'Shah Jahan' (Balaka, 1916), public domain Bengali literary work.",
    region: "Uttar Pradesh",
  },
  {
    id: "quote-ashoka-kalinga",
    quote:
      "Beloved-of-the-Gods feels remorse on having conquered Kalinga, for the conquest of an independent country involves slaughter, death, and deportation.",
    speaker: "Emperor Ashoka",
    workOrContext: "Major Rock Edict XIII (Shahbazgarhi / Kalsi / Erragudi)",
    yearLabel: "c. 256 BCE",
    sourceNote: "Epigraphia Indica / Archaeological Survey of India translations of Ashokan Rock Edict XIII.",
    region: "Odisha",
  },
  {
    id: "quote-babur-artisans",
    quote:
      "Another good thing in Hindustan is that it has unnumbered and endless workmen of every kind... 680 men worked daily on my buildings in Agra alone.",
    speaker: "Zahir-ud-din Muhammad Babur",
    workOrContext: "Baburnama (Memoirs of Babur)",
    yearLabel: "c. 1528",
    sourceNote: "Baburnama, translated by Annette Susannah Beveridge (1922), public domain historical chronicle.",
    region: "Uttar Pradesh",
  },
  {
    id: "quote-gandhi-dandi",
    quote:
      "With this, I am shaking the foundations of the British Empire.",
    speaker: "Mahatma Gandhi",
    workOrContext: "Dandi seashore at the conclusion of the Salt March",
    yearLabel: "6 April 1930",
    sourceNote: "Collected Works of Mahatma Gandhi, Vol. 43 (Navajivan Trust / Gandhi Heritage Portal).",
    region: "Gujarat",
  },
];

export const HERITAGE_TRIVIA: ExplainedTrivia[] = [
  {
    id: "trivia-taj-riverfront",
    topic: "Taj Mahal · Site Design",
    question: "Why is the Taj Mahal placed at the north end of the garden instead of in the middle?",
    verdict: "Mughal riverfront garden typology",
    explanation:
      "Unlike Humayun's Tomb in Delhi, which stands in the centre of a four-part charbagh, Agra's Mughal nobility built terraced riverfront gardens along the Yamuna. Placing the marble plinth at the river edge gave constant breezes, waterfront boat access, and a clear reflection in the central pools.",
    source: "Ebba Koch, The Complete Taj Mahal and the Riverfront Gardens of Agra (ASI / Thames & Hudson).",
    region: "Uttar Pradesh",
  },
  {
    id: "trivia-taj-minarets",
    topic: "Taj Mahal · Structural Engineering",
    question: "Are the Taj Mahal's four corner minarets perfectly vertical?",
    verdict: "No — they lean slightly outward",
    explanation:
      "Each of the four 40-metre minarets tilts outward by roughly 2 degrees from the tomb plinth. Builders designed this subtle outward angle so that in a severe earthquake a minaret would fall away from the central mausoleum rather than onto the dome.",
    source: "Archaeological Survey of India (ASI) structural conservation records.",
    region: "Uttar Pradesh",
  },
  {
    id: "trivia-taj-hands-myth",
    topic: "Taj Mahal · Separating Fact from Legend",
    question: "Did Shah Jahan cut off the hands of the artisans who built the Taj Mahal?",
    verdict: "No — unverified folk myth",
    explanation:
      "No contemporary Mughal chronicle, European traveller's diary (such as Tavernier or Bernier), or imperial ledger records any mutilation of artisans. Court historian Abdul Hamid Lahori's Padshahnama records salaries, land grants, and continued imperial service at Shahjahanabad (Delhi).",
    source: "Padshahnama by Abdul Hamid Lahori; ASI historical clarification.",
    region: "Uttar Pradesh",
  },
  {
    id: "trivia-taj-black-myth",
    topic: "Taj Mahal · Mahtab Bagh",
    question: "Was a matching 'Black Taj Mahal' planned across the Yamuna River?",
    verdict: "Debated legend; archaeology shows a moonlight garden",
    explanation:
      "Jean-Baptiste Tavernier wrote in 1665 that Shah Jahan intended another tomb across the river, sparking the 'Black Taj' story. Archaeological excavations at Mahtab Bagh in the 1990s uncovered an octagonal pool and white-plastered sandstone garden pavilions aligned with the Taj for evening reflection, not black marble foundations.",
    source: "ASI & Smithsonian / University of Illinois Mahtab Bagh excavation reports.",
    region: "Uttar Pradesh",
  },
  {
    id: "trivia-hawa-mahal",
    topic: "Hawa Mahal · Passive Cooling",
    question: "Why does Hawa Mahal in Jaipur have 953 small lattice windows (jharokhas)?",
    verdict: "Venturi-effect airflow & royal observation",
    explanation:
      "Built in 1799 by Maharaja Sawai Pratap Singh and designed by Lal Chand Ustad, the five-storey pink sandstone facade channels summer breezes through narrow openings (the Venturi effect) to cool the inner chambers while allowing royal women to observe street processions unseen.",
    source: "Rajasthan Department of Archaeology & Museums.",
    region: "Rajasthan",
  },
  {
    id: "trivia-ellora-topdown",
    topic: "Ellora Caves · Monolithic Carving",
    question: "How was the Kailasa Temple (Cave 16) at Ellora constructed?",
    verdict: "Carved downward from a single basalt cliff",
    explanation:
      "Under Rashtrakuta King Krishna I in the 8th century, stonecutters excavated roughly 200,000 tonnes of Deccan basalt from the top of the cliff downward, leaving behind a free-standing temple, courtyard, and life-size elephants without mortar.",
    source: "Archaeological Survey of India, Ellora World Heritage dossier.",
    region: "Maharashtra",
  },
];

export const TAJ_SPOTTING: ArchitecturalSpot[] = [
  {
    id: "spot-calligraphy",
    title: "Optically scaled calligraphy",
    whereToLook: "Black jasper Quranic inscriptions framing the main southern pishtaq (arch)",
    explanation:
      "Calligrapher Amanat Khan gradually increased the size of the inlaid letters as the arch rises, so from ground level every line appears uniform in size.",
    diagramNote: "Schematic proportion guide: upper bands are sculpted larger than lower eye-level bands.",
    isReconstruction: true,
    source: "ASI Agra Circle epigraphic notes; Wayne Begley & Z.A. Desai, Taj Mahal: The Illumined Tomb.",
  },
  {
    id: "spot-pietra-dura",
    title: "Parchin kari (pietra dura) stone inlay",
    whereToLook: "Lower marble dado panels and cenotaph screen inside the main chamber",
    explanation:
      "Semi-precious stones — lapis lazuli, carnelian, malachite, jasper, and jade — were hand-cut to paper-thin tolerance and fitted into carved recesses in Makrana marble.",
    diagramNote: "Macro floral motif schematic showing carved marble sockets.",
    isReconstruction: true,
    source: "ASI conservation & material inventory.",
  },
  {
    id: "spot-symmetry",
    title: "Mosque and Jawab ('answer') balance",
    whereToLook: "Red sandstone pavilions flanking the marble plinth on the west and east",
    explanation:
      "The western pavilion faces Mecca and serves as a working mosque. The eastern pavilion (the Jawab) mirrors it in red sandstone and white marble purely for architectural symmetry.",
    diagramNote: "Schematic axial mirror line across the riverfront terrace.",
    isReconstruction: true,
    source: "Ebba Koch, The Complete Taj Mahal.",
  },
  {
    id: "spot-double-dome",
    title: "Inner and outer double dome",
    whereToLook: "Central bulbous onion dome rising above the chamfered octagonal hall",
    explanation:
      "An inner ceiling dome keeps the interior tomb chamber human-scaled and resonant, while a tall outer dome gives the monument its commanding silhouette against the Yamuna sky.",
    diagramNote: "Cross-sectional schematic showing the structural void between inner and outer shells.",
    isReconstruction: true,
    source: "ASI architectural survey.",
  },
];

export const MUGHAL_FAMILY_TREE: FamilyMember[] = [
  {
    id: "babur",
    name: "Babur",
    years: "1483–1530 (Reigned 1526–1530)",
    role: "Founder of the Mughal Empire",
    generation: 1,
    relationToTaj: "Great-great-grandfather of Shah Jahan",
    architecturalLegacy:
      "Introduced the geometric Persian charbagh (four-part garden) with running water channels along the Yamuna at Agra.",
    source: "Baburnama; Britannica / ASI Mughal garden records.",
  },
  {
    id: "humayun",
    name: "Humayun",
    years: "1508–1556 (Reigned 1530–1540, 1555–1556)",
    role: "Second Mughal Emperor",
    generation: 2,
    relationToTaj: "Great-grandfather of Shah Jahan",
    architecturalLegacy:
      "His Delhi tomb (commissioned 1569–70 by Empress Bega Begum) established the monumental Mughal garden-mausoleum and double dome that inspired the Taj Mahal.",
    source: "ASI Humayun's Tomb World Heritage dossier.",
  },
  {
    id: "akbar",
    name: "Akbar",
    years: "1542–1605 (Reigned 1556–1605)",
    role: "Third Mughal Emperor",
    generation: 3,
    relationToTaj: "Grandfather of Shah Jahan",
    architecturalLegacy:
      "Built the red-sandstone Agra Fort across the river bend and Fatehpur Sikri, forging the Indo-Islamic stone synthesis.",
    source: "Akbarnama by Abul Fazl; ASI Agra Fort documentation.",
  },
  {
    id: "jahangir",
    name: "Jahangir & Nur Jahan",
    years: "1569–1627 (Reigned 1605–1627)",
    role: "Fourth Mughal Emperor & Empress",
    generation: 4,
    relationToTaj: "Parents of Shah Jahan (Nur Jahan was aunt of Mumtaz Mahal)",
    architecturalLegacy:
      "Nur Jahan commissioned the Tomb of I'timad-ud-Daulah in Agra (1622–1628), pioneering white Makrana marble surfaces inlaid with pietra dura.",
    source: "Tuzuk-i-Jahangiri; ASI Agra records.",
  },
  {
    id: "shah-jahan",
    name: "Shah Jahan & Mumtaz Mahal",
    years: "1592–1666 (Reigned 1628–1658) · Mumtaz Mahal 1593–1631",
    role: "Fifth Mughal Emperor & Empress",
    generation: 5,
    relationToTaj: "Patron and dedicatee of the Taj Mahal (commissioned 1632)",
    architecturalLegacy:
      "Commissioned the Taj Mahal, Moti Masjid at Agra Fort, and Shahjahanabad (Red Fort & Jama Masjid) in Delhi.",
    source: "Padshahnama by Abdul Hamid Lahori.",
  },
  {
    id: "successors",
    name: "Jahanara Begum, Dara Shikoh & Aurangzeb",
    years: "1614–1707",
    role: "Imperial children of Shah Jahan & Mumtaz Mahal",
    generation: 6,
    relationToTaj: "Daughters & sons; Aurangzeb confined Shah Jahan in Agra Fort (1658–1666)",
    architecturalLegacy:
      "Jahanara Begum cared for Shah Jahan in his final years in Agra Fort overlooking the Taj Mahal and designed Chandni Chowk in Delhi.",
    source: "Mughal court chronicles; ASI Agra Fort & Taj Mahal records.",
  },
];

export const TAJ_MAP_LAYERS: MapOverlayLayer[] = [
  {
    id: "1648",
    label: "1648 Mughal Plan",
    eraLabel: "1648 · Imperial Riverfront Complex",
    summary:
      "Schematic reconstruction of the original four-zone layout: Yamuna waterfront terrace, Charbagh garden, Jilaukhana forecourt, and Mumtazabad (Taj Ganj) caravanserai bazaar.",
    landmarks: [
      { id: "yamuna", name: "Yamuna River", detail: "Northern natural boundary and water source for fountains.", x: 50, y: 12, kind: "river" },
      { id: "mahtab", name: "Mahtab Bagh", detail: "Moonlight garden aligned across the river (excavated 1990s).", x: 50, y: 4, kind: "garden" },
      { id: "tomb", name: "Mausoleum Plinth", detail: "White marble tomb terrace flanked by Mosque (W) and Jawab (E).", x: 50, y: 27, kind: "monument" },
      { id: "charbagh", name: "Charbagh Garden", detail: "Four-quadrant sunken parterre garden with central marble tank.", x: 50, y: 50, kind: "garden" },
      { id: "gate", name: "Darwaza-i-Rauza", detail: "Great sandstone gate separating sacred garden from forecourt.", x: 50, y: 72, kind: "gate" },
      { id: "bazaar", name: "Taj Ganj (Mumtazabad)", detail: "17th-century planned market & caravanserais funding upkeep.", x: 50, y: 90, kind: "bazaar" },
    ],
    reconstructionNotice:
      "Schematic historical reconstruction based on 17th-century Mughal layout descriptions and ASI site geometry — not a scaled survey map.",
    source: "Ebba Koch, The Complete Taj Mahal; Archaeological Survey of India site plan.",
  },
  {
    id: "1890",
    label: "1890s Archival Context",
    eraLabel: "c. 1890–1900 · Photochrom Viewpoint",
    summary:
      "Shows the garden transition during late 19th-century British stewardship, when dense fruit orchards gave way to clipped lawns photographed in the Detroit Publishing Co. photochrom.",
    landmarks: [
      { id: "yamuna90", name: "Yamuna Riverbank", detail: "Unembanked river bend behind the marble plinth.", x: 50, y: 12, kind: "river" },
      { id: "tomb90", name: "Taj Mausoleum", detail: "Captured from slightly elevated southern garden vantage.", x: 50, y: 27, kind: "monument" },
      { id: "lawns90", name: "Open Cypress & Lawns", detail: "Cleared Victorian-style lawns replacing earlier orchard trees.", x: 50, y: 50, kind: "garden" },
      { id: "vantage90", name: "c. 1890 Camera Axis", detail: "Photochrom viewpoint looking north across the central tank.", x: 58, y: 68, kind: "gate" },
    ],
    reconstructionNotice:
      "Schematic overlay matching the c. 1890–1900 Detroit Publishing Co. photochrom perspective; viewpoint differs from the 2016 photo.",
    source: "Detroit Publishing Co. / Photoglob Zürich archival image; ASI conservation history.",
  },
  {
    id: "2016",
    label: "Present Visitor Axis",
    eraLabel: "Contemporary · UNESCO Protected Zone",
    summary:
      "Highlights the current pedestrian conservation zone: East and West gates, low-emission approach, marble plinth circulation, and Taj Museum in the Jal Mahal pavilion.",
    landmarks: [
      { id: "yamuna16", name: "Yamuna Buffer Zone", detail: "Protected riverine air-quality and monument buffer.", x: 50, y: 12, kind: "river" },
      { id: "tomb16", name: "Main Marble Terrace", detail: "Shoe-cover / barefoot marble platform & central chamber.", x: 50, y: 27, kind: "monument" },
      { id: "museum16", name: "Taj Museum (West)", detail: "Houses Mughal architectural drawings and calligraphy panels.", x: 24, y: 52, kind: "garden" },
      { id: "eastgate", name: "East Gate Approach", detail: "Pedestrian shuttle / walk corridor from Shilpgram.", x: 76, y: 74, kind: "gate" },
      { id: "westgate", name: "West Gate Approach", detail: "Approach from Fatehpuri / Agra Cantt side.", x: 24, y: 74, kind: "gate" },
    ],
    reconstructionNotice:
      "Schematic orientation diagram for visitor context. Always follow on-site ASI signage and current gate rules.",
    source: "UNESCO World Heritage Site boundary notes & ASI Agra Circle.",
  },
];

export const TAJ_MILESTONES: TimelineMilestone[] = [
  {
    id: "taj-1631",
    year: 1631,
    yearLabel: "1631",
    title: "Death of Mumtaz Mahal",
    summary:
      "Empress Arjumand Banu Begum (Mumtaz Mahal) dies in Burhanpur; her remains are temporarily buried there before transfer to Agra.",
    source: "Padshahnama, Abdul Hamid Lahori.",
    placeId: CURATED_MEDIA[0].id,
  },
  {
    id: "taj-1632",
    year: 1632,
    yearLabel: "1632",
    title: "Commission & foundation",
    summary:
      "Shah Jahan acquires the riverfront plot of Raja Jai Singh of Amber and begins deep brick-well foundations along the Yamuna bank.",
    source: "Imperial farmans preserved in Jaipur & ASI Agra archives.",
    placeId: CURATED_MEDIA[0].id,
  },
  {
    id: "taj-1648",
    year: 1648,
    yearLabel: "1648",
    title: "Main mausoleum & charbagh completed",
    summary:
      "The marble mausoleum, mosque, jawab, and inner charbagh are substantially finished; outer Jilaukhana forecourts complete by 1653.",
    source: "Padshahnama / ASI chronology.",
    placeId: CURATED_MEDIA[0].id,
  },
  {
    id: "taj-1666",
    year: 1666,
    yearLabel: "1666",
    title: "Shah Jahan laid to rest",
    summary:
      "After eight years confined in Agra Fort's Musamman Burj, Shah Jahan is buried beside Mumtaz Mahal in the lower crypt.",
    source: "ASI Taj Mahal historical chronology.",
    placeId: CURATED_MEDIA[0].id,
  },
  {
    id: "taj-1900",
    year: 1895,
    yearLabel: "c. 1890–1900",
    title: "Archival photochrom captured",
    summary:
      "Detroit Publishing Co. / Photoglob Zürich publishes a colour photochrom of the Taj Mahal before early 20th-century Curzon-era restorations.",
    source: HISTORIC_TAJ.sourceUrl,
    placeId: CURATED_MEDIA[0].id,
  },
  {
    id: "taj-1983",
    year: 1983,
    yearLabel: "1983",
    title: "UNESCO World Heritage inscription",
    summary:
      "Inscribed under criterion (i) as a masterpiece of Indo-Islamic architecture; Taj Trapezium Zone air-protection rules follow.",
    source: "UNESCO World Heritage Centre.",
    placeId: CURATED_MEDIA[0].id,
  },
];

export const MONUMENT_QUIZ_ITEMS: MonumentQuizQuestion[] = [
  {
    id: "quiz-taj",
    placeId: CURATED_MEDIA[0].id,
    placeName: CURATED_MEDIA[0].place,
    stateName: CURATED_MEDIA[0].state,
    image: CURATED_MEDIA[0].image,
    photoCredit: CURATED_MEDIA[0].author,
    photoLicense: CURATED_MEDIA[0].license,
    cluePrimary: "Commissioned in 1632 on a terraced Yamuna riverbank using white Makrana marble.",
    clueSecondary: "Flanked symmetrically by a red sandstone mosque and its twin Jawab pavilion.",
    options: ["Taj Mahal", "Humayun's Tomb", "Bibi Ka Maqbara", "Victoria Memorial"],
    answer: "Taj Mahal",
    explanation:
      "Built by Shah Jahan in Agra between 1632 and the late 1640s, the Taj Mahal adapts the Mughal charbagh to a northern riverfront terrace.",
    source: "ASI / UNESCO World Heritage record.",
  },
  {
    id: "quiz-hawa",
    placeId: CURATED_MEDIA[1].id,
    placeName: CURATED_MEDIA[1].place,
    stateName: CURATED_MEDIA[1].state,
    image: CURATED_MEDIA[1].image,
    photoCredit: CURATED_MEDIA[1].author,
    photoLicense: CURATED_MEDIA[1].license,
    cluePrimary: "A five-storey pink-sandstone facade built in 1799 with 953 latticed jharokha windows.",
    clueSecondary: "Designed by Lal Chand Ustad in Jaipur so cool breezes funnel inward through small apertures.",
    options: ["Amber Fort", "Hawa Mahal", "City Palace, Udaipur", "Patwon Ki Haveli"],
    answer: "Hawa Mahal",
    explanation:
      "Maharaja Sawai Pratap Singh commissioned Hawa Mahal in 1799 as an extension of Jaipur's City Palace zenana facing Sireh Deori Bazaar.",
    source: "Rajasthan Department of Archaeology & Museums.",
  },
  {
    id: "quiz-virupaksha",
    placeId: CURATED_MEDIA[2].id,
    placeName: CURATED_MEDIA[2].place,
    stateName: CURATED_MEDIA[2].state,
    image: CURATED_MEDIA[2].image,
    photoCredit: CURATED_MEDIA[2].author,
    photoLicense: CURATED_MEDIA[2].license,
    cluePrimary: "A granite Dravidian gopuram rising over the sacred bazaar along the Tungabhadra river.",
    clueSecondary: "Expanded in the 14th–16th centuries as the living religious heart of the Vijayanagara capital.",
    options: ["Meenakshi Temple", "Brihadisvara Temple", "Virupaksha Temple", "Shore Temple"],
    answer: "Virupaksha Temple",
    explanation:
      "Standing at Hampi in Karnataka, Virupaksha Temple remained an active site of worship even after the 1565 Battle of Talikota.",
    source: "ASI Group of Monuments at Hampi dossier.",
  },
  {
    id: "quiz-golden",
    placeId: CURATED_MEDIA[3].id,
    placeName: CURATED_MEDIA[3].place,
    stateName: CURATED_MEDIA[3].state,
    image: CURATED_MEDIA[3].image,
    photoCredit: CURATED_MEDIA[3].author,
    photoLicense: CURATED_MEDIA[3].license,
    cluePrimary: "Set at the centre of the Amrit Sarovar tank and reached across a marble causeway.",
    clueSecondary: "Guru Arjan installed the Adi Granth here in 1604; later gilded under Maharaja Ranjit Singh.",
    options: ["Golden Temple", "Bangla Sahib", "Hazur Sahib", "Lotus Temple"],
    answer: "Golden Temple",
    explanation:
      "Sri Harmandir Sahib in Amritsar features four entrances welcoming visitors from all directions and hosts the daily community kitchen (langar).",
    source: "Shiromani Gurdwara Parbandhak Committee / Amritsar historical records.",
  },
];

export const RELATED_WORKS: RelatedWork[] = [
  {
    id: "work-padshahnama",
    kind: "chronicle",
    title: "Padshahnama (Book of the Emperor)",
    creatorOrOrigin: "Abdul Hamid Lahori",
    period: "1640s · Court Chronicle",
    summary:
      "Primary Persian court history recording Shah Jahan's first twenty regnal years, including the 1632 acquisition of the Agra plot, artisans' rolls, and Taj Mahal construction.",
    sourceNote: "Royal Collection Trust / ASI historical bibliography.",
  },
  {
    id: "work-ebba-koch",
    kind: "literature",
    title: "The Complete Taj Mahal and the Riverfront Gardens of Agra",
    creatorOrOrigin: "Ebba Koch",
    period: "2006 · Architectural Survey",
    summary:
      "Measured architectural study documenting the Taj complex alongside Agra's Mughal waterfront gardens and Mahtab Bagh.",
    sourceNote: "Published architectural scholarship (Thames & Hudson).",
  },
  {
    id: "work-baburnama",
    kind: "chronicle",
    title: "Baburnama (Memoirs of Babur)",
    creatorOrOrigin: "Zahir-ud-din Muhammad Babur",
    period: "c. 1528 · Primary Memoir",
    summary:
      "First-hand observation of North India's geography, builders, and early charbagh gardens laid out along the Yamuna at Agra.",
    sourceNote: "Public domain historical text (tr. A. S. Beveridge).",
  },
  {
    id: "work-videos",
    kind: "film_catalog",
    title: "Curated Landmark Films",
    creatorOrOrigin: "Aaroh Approved Video Catalog",
    period: "Hosted & Moderator-Reviewed",
    summary:
      "Watch approved place films with captions and creator attribution when available in the catalog.",
    sourceNote: "Served only from /videos when curator-approved entries exist.",
    route: "/videos",
  },
  {
    id: "work-cinema",
    kind: "film_catalog",
    title: "Landmark Still Photograph Gallery",
    creatorOrOrigin: "Wikimedia Commons Licensed Stills",
    period: "1890s – 2026",
    summary:
      "Browse high-resolution still photographs with optional slow-pan display (distinct from curated films).",
    sourceNote: "Curated media catalog with per-photo license links.",
    route: "/cinema",
  },
];

export const CAPTIONED_SHORT_STORIES: CaptionedShortStory[] = [
  {
    id: "short-taj-waterfront",
    title: "From Riverfront Garden to Marble Monument",
    region: "Uttar Pradesh",
    era: "Medieval · 1632–1648",
    placeId: CURATED_MEDIA[0].id,
    image: CURATED_MEDIA[0].image,
    imageAlt: "Contemporary photograph of the Taj Mahal in Agra",
    credit: CURATED_MEDIA[0].author,
    license: CURATED_MEDIA[0].license,
    frames: [
      {
        caption: "1632 · Choosing the Yamuna bend",
        detail:
          "Shah Jahan's architects anchored deep masonry wells into the riverbank so the heavy marble terrace could stand steady above seasonal monsoon floods.",
      },
      {
        caption: "1640s · Stone from across South & Central Asia",
        detail:
          "White marble arrived from Makrana in Rajasthan, paired with red sandstone from Fatehpur Sikri and semi-precious inlay stones from Badakhshan, Rajasthan, and Sri Lanka.",
      },
      {
        caption: "c. 1890–2016 · Two centuries in the lens",
        detail:
          "Archival photochroms from c. 1890–1900 and modern 2016 views show changing garden plantings around an unchanged marble silhouette.",
      },
    ],
    source: "Padshahnama; ASI Agra Circle; curated Commons photography.",
  },
  {
    id: "short-hampi-living-temple",
    title: "Hampi After the Empire",
    region: "Karnataka",
    era: "Medieval · 1336–1565+",
    placeId: CURATED_MEDIA[2].id,
    image: CURATED_MEDIA[2].image,
    imageAlt: "Virupaksha Temple gopuram at Hampi",
    credit: CURATED_MEDIA[2].author,
    license: CURATED_MEDIA[2].license,
    frames: [
      {
        caption: "1336 · Capital on the Tungabhadra",
        detail:
          "Harihara and Bukka founded Vijayanagara amid granite boulders, linking sacred shrines with fortified irrigation channels and stone bazaars.",
      },
      {
        caption: "1565 · The city falls, the shrine endures",
        detail:
          "Even after the Battle of Talikota left royal enclosures in ruins, daily worship continued inside Virupaksha Temple.",
      },
    ],
    source: "ASI Group of Monuments at Hampi; Karnataka heritage catalog.",
  },
  {
    id: "short-jaipur-winds",
    title: "Cooling Stone in the Pink City",
    region: "Rajasthan",
    era: "Early Modern · 1799",
    placeId: CURATED_MEDIA[1].id,
    image: CURATED_MEDIA[1].image,
    imageAlt: "Facade of Hawa Mahal in Jaipur",
    credit: CURATED_MEDIA[1].author,
    license: CURATED_MEDIA[1].license,
    frames: [
      {
        caption: "1799 · Five storeys, one-room depth",
        detail:
          "Lal Chand Ustad shaped Hawa Mahal like a honeycomb screen of 953 jharokhas so hot desert air cools as it accelerates through narrow apertures.",
      },
      {
        caption: "Living street theatre",
        detail:
          "Built directly onto the bazaar street line, the facade let palace residents watch processions while keeping private quarters shaded.",
      },
    ],
    source: "Rajasthan Department of Archaeology & Museums.",
  },
];

export const PLACE_ENRICHMENTS: PlaceSceneEnrichment[] = [
  {
    placeNames: ["Taj Mahal"],
    beginningsNote:
      "Commissioned in 1632 by Emperor Shah Jahan for Mumtaz Mahal on a riverfront plot along the Yamuna in Agra, originally owned by Raja Jai Singh of Amber.",
    peopleNote:
      "Key figures include Empress Mumtaz Mahal (1593–1631), Emperor Shah Jahan (reigned 1628–1658), calligrapher Amanat Khan (whose signature is inscribed inside the dome), and chief architect Ustad Ahmad Lahori credited in contemporary verses.",
    turningPointNote:
      "Unlike earlier centre-garden tombs like Humayun's Tomb, the Taj placed its white Makrana marble plinth at the river's edge, backed by brick-well foundations.",
    transformationNote:
      "Completed in the 1640s with its red sandstone Mosque and symmetric Jawab; in the late 19th century, British-era gardeners cleared dense fruit trees into open lawns visible in c. 1890–1900 archival photochroms.",
    survivingDetailsNote:
      "Look for Amanat Khan's optically scaled calligraphy, pietra dura floral inlays, 2-degree outward-leaning minarets, and the Mahtab Bagh alignment across the Yamuna.",
    sourceTitle: "ASI Taj Mahal Record & Padshahnama",
  },
  {
    placeNames: ["Hawa Mahal"],
    beginningsNote:
      "Built in 1799 by Maharaja Sawai Pratap Singh as an extension of Jaipur's City Palace facing Sireh Deori Bazaar.",
    peopleNote:
      "Architect Lal Chand Ustad designed the five-storey pyramidal red-and-pink sandstone facade for the royal household.",
    turningPointNote:
      "Its 953 small jharokha lattices used passive Venturi airflow to draw desert breezes across interior water channels.",
    survivingDetailsNote:
      "Notice that the iconic street-facing facade is only one room deep; entry is from the rear courtyard side rather than the bazaar front.",
    sourceTitle: "Rajasthan Department of Archaeology & Museums",
  },
  {
    placeNames: ["Virupaksha Temple", "Hampi", "Hampi Ruins"],
    beginningsNote:
      "Originally a riverside shrine to Pampa and Virupaksha, the temple grew dramatically after Harihara and Bukka founded Vijayanagara in 1336.",
    peopleNote:
      "Expanded under Vijayanagara rulers including Krishnadevaraya (early 16th century), who added the tall eastern gopuram and pillared mandapa.",
    turningPointNote:
      "When the Battle of Talikota (1565) ended Vijayanagara's imperial era, the palace core fell silent while Virupaksha Temple remained an active living sanctuary.",
    survivingDetailsNote:
      "Look inside the dark western wall near the entrance for the inverted pinhole camera projection of the main gopuram cast through a narrow stone aperture.",
    sourceTitle: "ASI Group of Monuments at Hampi",
  },
  {
    placeNames: ["Golden Temple", "Harmandir Sahib"],
    beginningsNote:
      "Guru Ram Das excavated the sacred Amrit Sarovar tank in the 1570s; Guru Arjan completed the Harmandir Sahib and installed the Adi Granth in 1604.",
    peopleNote:
      "Sufi saint Mian Mir of Lahore is remembered in Sikh tradition for laying the foundation stone, and Maharaja Ranjit Singh later gilded the upper sanctum in the early 19th century.",
    turningPointNote:
      "Designed with four entrances opening to all four directions and set lower than surrounding streets to express humility and universal welcome.",
    survivingDetailsNote:
      "The complex sustains continuous kirtan and a community kitchen (langar) serving tens of thousands of visitors daily.",
    sourceTitle: "Amritsar Heritage & SGPC Historical Records",
  },
  {
    placeNames: ["Ajanta Caves"],
    beginningsNote:
      "Carved into a horseshoe-shaped basalt gorge of the Waghora river in two distinct phases: Satavahana-era caves (2nd–1st century BCE) and Vakataka-era caves (c. 460–480 CE).",
    peopleNote:
      "Supported by Vakataka Emperor Harishena, his minister Varahadeva, and local feudatories who funded monumental painted viharas and chaityas.",
    turningPointNote:
      "After the Vakataka decline, the gorge fell out of regular use until British officer John Smith chanced upon Cave 10 while tracking a tiger in 1819.",
    survivingDetailsNote:
      "Tempera murals using mineral pigments (lapis lazuli, ochre, lime) depict Jataka stories and Gupta-Vakataka courtly life inside Caves 1, 2, 16, and 17.",
    sourceTitle: "ASI Ajanta Caves World Heritage Record",
  },
];

export function findPlaceEnrichment(placeName?: string | null): PlaceSceneEnrichment | null {
  if (!placeName) return null;
  const normalized = placeName.trim().toLowerCase();
  return (
    PLACE_ENRICHMENTS.find((item) =>
      item.placeNames.some((candidate) => normalized.includes(candidate.toLowerCase()))
    ) ?? null
  );
}
