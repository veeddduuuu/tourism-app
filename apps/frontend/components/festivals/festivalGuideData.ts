import type { Festival } from "../../services/contracts";

export type CalendarSystem =
  | "gregorian_fixed"
  | "solar_regional"
  | "lunisolar"
  | "islamic_lunar"
  | "seasonal_window";

export type OccurrenceVerificationStatus =
  | "confirmed"
  | "unconfirmed_lunar"
  | "conflicting_sources"
  | "seasonal_month_only";

export type AccessEvidenceStatus =
  | "confirmed_change"
  | "no_confirmed_closure"
  | "unknown";

export interface FestivalVenue {
  name: string;
  city: string;
  state: string;
  note?: string;
}

export interface FestivalOccurrenceRecord {
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: OccurrenceVerificationStatus;
  sources: string[];
  freshness: string; // YYYY-MM-DD review date
  uncertaintyNote?: string;
  /** Alternative date range when reviewed sources disagree. */
  alternateRange?: {
    startDate: string;
    endDate: string;
    source: string;
  };
}

export interface AccessEvidence {
  status: AccessEvidenceStatus;
  summary: string;
  affectedAreas: string[];
  source: string | null;
  verifiedAt: string | null;
}

export interface FestivalGuideProfile {
  key: string;
  calendarSystem: CalendarSystem;
  localityScope: "city" | "state" | "national";
  significance: string;
  regionalFoods: string[];
  etiquette: string[];
  venues: FestivalVenue[];
  occurrences: FestivalOccurrenceRecord[];
  accessEvidence?: AccessEvidence;
  guideSource: string;
  reviewedAt: string;
}

export interface ResolvedFestivalGuide {
  festival: Festival;
  calendarSystem: CalendarSystem;
  localityScope: "city" | "state" | "national";
  significance: string | null;
  traditions: string | null;
  regionalFoods: string[];
  etiquette: string[];
  venues: FestivalVenue[];
  occurrences: FestivalOccurrenceRecord[];
  accessEvidence: AccessEvidence;
  sources: string[];
  freshness: string | null;
  uncertaintyNotes: string[];
}

export const DEFAULT_ACCESS_EVIDENCE: AccessEvidence = {
  status: "no_confirmed_closure",
  summary:
    "No confirmed monument or road closures are on file. A celebration does not automatically close nearby sights — check local timings and traffic advisories before travel.",
  affectedAreas: [],
  source: null,
  verifiedAt: null,
};

const PROFILES: Record<string, FestivalGuideProfile> = {
  diwali: {
    key: "diwali",
    calendarSystem: "lunisolar",
    localityScope: "national",
    significance:
      "Observed across India over five days around the autumn new moon (Kartik Amavasya), celebrating light, renewal, and family gatherings.",
    regionalFoods: ["Kaju katli", "Besan ladoo", "Chakli & chiwda", "Gujiya"],
    etiquette: [
      "Expect family-focused evenings on Lakshmi Puja night; many small shops close early.",
      "Ask before photographing private household rangoli or pujas.",
      "Carry a mask or choose quieter parks if sensitive to evening firecracker smoke.",
    ],
    venues: [
      { name: "Johari Bazaar & Walled City", city: "Jaipur", state: "Rajasthan", note: "Illuminated heritage markets" },
      { name: "Dashashwamedh & river ghats", city: "Varanasi", state: "Uttar Pradesh", note: "Evening oil lamps along the Ganga" },
      { name: "Harmandir Sahib complex", city: "Amritsar", state: "Punjab", note: "Bandi Chhor Divas illuminations" },
    ],
    occurrences: [
      {
        year: 2026,
        startDate: "2026-11-06",
        endDate: "2026-11-10",
        status: "unconfirmed_lunar",
        sources: ["Indian lunisolar panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Diwali follows the Kartik Amavasya lunar calendar; regional start dates and main Lakshmi Puja evening can vary by one day across states.",
      },
      {
        year: 2027,
        startDate: "2027-10-27",
        endDate: "2027-10-31",
        status: "unconfirmed_lunar",
        sources: ["Indian lunisolar panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Lunar date estimate; confirm regional panchang and local holiday notices closer to travel.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  holi: {
    key: "holi",
    calendarSystem: "lunisolar",
    localityScope: "national",
    significance:
      "Marks the arrival of spring with Holika Dahan bonfires on the full-moon eve followed by daytime colour play.",
    regionalFoods: ["Gujiya", "Thandai", "Malpua", "Puran poli"],
    etiquette: [
      "Play colours only with willing participants and use natural gulal.",
      "Protect cameras and phones in sealed pouches during morning street play.",
      "Plan indoor or afternoon sightseeing after midday when street play winds down.",
    ],
    venues: [
      { name: "Banke Bihari & Braj temples", city: "Mathura", state: "Uttar Pradesh", note: "Multi-day temple celebrations" },
      { name: "Old City squares", city: "Jaipur", state: "Rajasthan", note: "Community bonfires and music" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-03-21",
        endDate: "2027-03-22",
        status: "unconfirmed_lunar",
        sources: ["Indian lunisolar panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Holi shifts annually with the Phalguna full moon; Braj celebrations begin several days earlier than the main national day.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "ganesh chaturthi": {
    key: "ganesh chaturthi",
    calendarSystem: "lunisolar",
    localityScope: "state",
    significance:
      "Ten-day civic and household celebration welcoming Ganesha, rooted in Maharashtra's historic public mandals and culminating in Anant Chaturdashi visarjan.",
    regionalFoods: ["Ukadiche modak", "Puran poli", "Karanji", "Kothimbir vadi"],
    etiquette: [
      "Remove footwear before entering pandal sanctums and follow queue marshals.",
      "Visit major pandals in the morning to avoid peak evening footfall.",
      "Allow extra transit time on installation day and final immersion day.",
    ],
    venues: [
      { name: "Kasba Ganpati & Dagdusheth Halwai", city: "Pune", state: "Maharashtra", note: "Historic Manache Ganpati mandals" },
      { name: "Lalbaug & Girgaon Chowpatty", city: "Mumbai", state: "Maharashtra", note: "Public pandals and coastal immersion" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-09-04",
        endDate: "2027-09-14",
        status: "unconfirmed_lunar",
        sources: ["Maharashtra lunisolar panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Bhadrapada Shukla Chaturthi shifts yearly; immersion days vary (1.5, 5, 7, or 10 days) by household and mandal.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "gudi padwa": {
    key: "gudi padwa",
    calendarSystem: "lunisolar",
    localityScope: "state",
    significance:
      "Marathi lunisolar new year celebrated across Maharashtra with decorated gudis outside homes and morning Shobha Yatra cultural processions.",
    regionalFoods: ["Puran poli", "Shrikhand-puri", "Neem-jaggery prasad", "Kothimbir vadi"],
    etiquette: [
      "Morning Shobha Yatras in old-city lanes are lively and family-friendly; arrive early for clear viewing.",
      "Ask before photographing traditional dhol-tasha troupes at close range.",
    ],
    venues: [
      { name: "Laxmi Road & Shaniwar Wada area", city: "Pune", state: "Maharashtra", note: "Morning Shobha Yatra processions" },
      { name: "Girgaon & Dadar", city: "Mumbai", state: "Maharashtra", note: "Traditional new year parades" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-04-07",
        endDate: "2027-04-07",
        status: "unconfirmed_lunar",
        sources: ["Maharashtra panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote: "Chaitra Shukla Pratipada shifts between late March and mid-April each year.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  onam: {
    key: "onam",
    calendarSystem: "solar_regional",
    localityScope: "state",
    significance:
      "Kerala's ten-day harvest festival welcoming King Mahabali, peaking on Thiruvonam with floral pookalams, community feasts, and boat races.",
    regionalFoods: ["Onam sadya", "Avial", "Palada payasam", "Banana chips"],
    etiquette: [
      "Reserve Onam sadya seating in advance during Thiruvonam week.",
      "Do not step on courtyard pookalam flower carpets.",
    ],
    venues: [
      { name: "Tripunithura & Fort Kochi", city: "Kochi", state: "Kerala", note: "Athachamayam parade and cultural stages" },
      { name: "Alappuzha backwaters", city: "Alappuzha", state: "Kerala", note: "Regional snake-boat race season" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-09-03",
        endDate: "2027-09-12",
        status: "unconfirmed_lunar",
        sources: ["Malayalam Chingam calendar estimate"],
        freshness: "2026-12-18",
        uncertaintyNote: "Thiruvonam follows the Malayalam Chingam nakshatra; confirm exact state holiday dates before booking.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  pongal: {
    key: "pongal",
    calendarSystem: "solar_regional",
    localityScope: "state",
    significance:
      "Four-day Tamil harvest thanksgiving aligned with the sun's northward journey (Thai month), honouring nature, sun, and cattle.",
    regionalFoods: ["Ven pongal", "Sakkarai pongal", "Sugarcane", "Medhu vada"],
    etiquette: [
      "Many intercity buses and trains in Tamil Nadu book out weeks ahead as families travel home.",
      "Respect village livestock traditions on Mattu Pongal.",
    ],
    venues: [
      { name: "Meenakshi temple precinct & villages", city: "Madurai", state: "Tamil Nadu", note: "Traditional harvest celebrations" },
      { name: "Mylapore", city: "Chennai", state: "Tamil Nadu", note: "Kolam contests and cultural programmes" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-01-14",
        endDate: "2027-01-17",
        status: "confirmed",
        sources: ["Tamil solar calendar (Thai 1)"],
        freshness: "2026-12-18",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "durga puja": {
    key: "durga puja",
    calendarSystem: "lunisolar",
    localityScope: "state",
    significance:
      "Five-day autumn celebration of Goddess Durga across West Bengal, transforming neighbourhoods into open-air art installations.",
    regionalFoods: ["Khichuri bhog", "Luchi & aloor dom", "Sandesh", "Mishti doi"],
    etiquette: [
      "Pandal hopping is busiest from dusk until midnight; early mornings are calmer for photography.",
      "Wear comfortable walking footwear and follow one-way pedestrian corridors.",
    ],
    venues: [
      { name: "North & South Kolkata pandals", city: "Kolkata", state: "West Bengal", note: "Heritage bonedi bari and themed pandals" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-10-06",
        endDate: "2027-10-10",
        status: "unconfirmed_lunar",
        sources: ["Bengali panjika estimate"],
        freshness: "2026-12-18",
        uncertaintyNote: "Shashthi through Dashami follow the lunar tithi; exact puja hours are confirmed in annual panjikas.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  teej: {
    key: "teej",
    calendarSystem: "lunisolar",
    localityScope: "city",
    significance:
      "Monsoon festival celebrating Parvati and the rains, featuring a historic evening procession from the City Palace through Jaipur's walled bazaars.",
    regionalFoods: ["Ghevar", "Feni", "Dal baati churma"],
    etiquette: [
      "Arrive before late afternoon along Tripolia Bazaar for unobstructed views of the procession.",
      "Keep valuables secure in dense bazaar crowds.",
    ],
    venues: [
      { name: "Tripolia Gate to Talkatora", city: "Jaipur", state: "Rajasthan", note: "Traditional Teej Mata procession route" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-08-05",
        endDate: "2027-08-06",
        status: "conflicting_sources",
        sources: ["Rajasthan panchang estimate", "Regional tourism calendar"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Hariyali Teej (Shravan) and Kajari Teej (Bhadrapada) are sometimes listed under the same name, and lunar tithi boundaries can shift the procession date by a day.",
        alternateRange: {
          startDate: "2027-08-06",
          endDate: "2027-08-07",
          source: "Regional tourism calendar",
        },
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "hornbill festival": {
    key: "hornbill festival",
    calendarSystem: "gregorian_fixed",
    localityScope: "city",
    significance:
      "Annual ten-day gathering of Nagaland's tribes at Kisama Heritage Village showcasing music, dance, crafts, and cuisine.",
    regionalFoods: ["Smoked pork with bamboo shoot", "Axone chutney", "Galho", "Sticky rice"],
    etiquette: [
      "Indian citizens require an Inner Line Permit (ILP) to enter Nagaland; arrange it before travel.",
      "Ask permission before taking close-up portraits of performers in ceremonial attire.",
    ],
    venues: [
      { name: "Kisama Heritage Village", city: "Kohima", state: "Nagaland", note: "Main festival arena, ~12 km south of Kohima" },
    ],
    occurrences: [
      {
        year: 2026,
        startDate: "2026-12-01",
        endDate: "2026-12-10",
        status: "confirmed",
        sources: ["Nagaland Tourism annual schedule (1–10 December)"],
        freshness: "2026-12-18",
      },
      {
        year: 2027,
        startDate: "2027-12-01",
        endDate: "2027-12-10",
        status: "confirmed",
        sources: ["Nagaland Tourism annual schedule (1–10 December)"],
        freshness: "2026-12-18",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  christmas: {
    key: "christmas",
    calendarSystem: "gregorian_fixed",
    localityScope: "national",
    significance:
      "Celebrated across India with midnight masses, carols, illuminated churches, and winter family feasts, especially vibrant in Goa, Kerala, and the Northeast.",
    regionalFoods: ["Bebinca", "Plum cake", "Kuswar", "Appam & stew"],
    etiquette: [
      "Dress modestly when attending Midnight Mass and silence phones inside churches.",
      "Coastal destinations like Goa experience peak winter travel demand in late December.",
    ],
    venues: [
      { name: "Old Goa churches & Panaji", city: "Panaji", state: "Goa", note: "Midnight Mass and street stars" },
      { name: "Fort Kochi & Park Street", city: "Kochi", state: "Kerala", note: "Illuminations and choir concerts" },
    ],
    occurrences: [
      {
        year: 2026,
        startDate: "2026-12-25",
        endDate: "2026-12-25",
        status: "confirmed",
        sources: ["Gregorian calendar (25 December)"],
        freshness: "2026-12-18",
      },
      {
        year: 2027,
        startDate: "2027-12-25",
        endDate: "2027-12-25",
        status: "confirmed",
        sources: ["Gregorian calendar (25 December)"],
        freshness: "2026-12-18",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "makar sankranti": {
    key: "makar sankranti",
    calendarSystem: "solar_regional",
    localityScope: "national",
    significance:
      "Solar harvest festival marking the sun's entry into Capricorn, observed with kite flying in Gujarat, til-gul in Maharashtra, and ritual dips across northern India.",
    regionalFoods: ["Tilgul ladoo", "Undhiyu & jalebi", "Khichdi", "Chikki"],
    etiquette: [
      "Watch for kite strings (manja) when riding two-wheelers or walking on rooftops in Gujarat and Rajasthan.",
    ],
    venues: [
      { name: "Sabarmati Riverfront & Old City", city: "Ahmedabad", state: "Gujarat", note: "Uttarayan kite-flying skies" },
      { name: "Sangam ghats", city: "Prayagraj", state: "Uttar Pradesh", note: "Magh Mela bathing day" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-01-14",
        endDate: "2027-01-14",
        status: "confirmed",
        sources: ["Indian solar calendar (14 January)"],
        freshness: "2026-12-18",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "eid-ul-fitr": {
    key: "eid-ul-fitr",
    calendarSystem: "islamic_lunar",
    localityScope: "national",
    significance:
      "Joyous feast marking the end of Ramadan, beginning with morning congregational prayers and family visits.",
    regionalFoods: ["Sheer khurma", "Seviyan", "Biryani", "Kebabs"],
    etiquette: [
      "Exact celebration day depends on local crescent moon sighting (Chand Raat) the evening prior.",
      "Dress modestly when visiting historic mosque precincts after morning prayers.",
    ],
    venues: [
      { name: "Jama Masjid & Old Delhi", city: "Delhi", state: "Delhi", note: "Festive evening food lanes" },
      { name: "Charminar & Laad Bazaar", city: "Hyderabad", state: "Telangana", note: "Chand Raat markets" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-03-09",
        endDate: "2027-03-10",
        status: "unconfirmed_lunar",
        sources: ["Hijri lunar calendar estimate"],
        freshness: "2026-12-18",
        uncertaintyNote:
          "Eid-ul-Fitr is confirmed only after local moon sighting and shifts ~11 days earlier each Gregorian year.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "rath yatra": {
    key: "rath yatra",
    calendarSystem: "lunisolar",
    localityScope: "city",
    significance:
      "Nine-day chariot procession in Puri where Jagannath, Balabhadra, and Subhadra travel along Bada Danda to Gundicha Temple.",
    regionalFoods: ["Mahaprasad", "Poda pitha", "Khaja", "Chhena poda"],
    etiquette: [
      "Grand Road (Bada Danda) becomes pedestrian-only during chariot pulling; hydrate well in coastal humidity.",
      "Note that entry inside the main Jagannath Temple sanctum has longstanding religious restrictions, while the street procession is open to all.",
    ],
    venues: [
      { name: "Bada Danda (Grand Road)", city: "Puri", state: "Odisha", note: "Chariot route between Jagannath and Gundicha temples" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-07-06",
        endDate: "2027-07-14",
        status: "unconfirmed_lunar",
        sources: ["Odisha panjika estimate"],
        freshness: "2026-12-18",
        uncertaintyNote: "Ashadha Shukla Dwitiya shifts yearly; confirm Puri temple schedule before booking.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  "pushkar camel fair": {
    key: "pushkar camel fair",
    calendarSystem: "lunisolar",
    localityScope: "city",
    significance:
      "Traditional Kartik livestock fair and pilgrimage gathering around Pushkar Lake combining folk music, crafts, and spiritual bathing.",
    regionalFoods: ["Malpua", "Kachori", "Dal baati churma"],
    etiquette: [
      "Remove shoes before stepping onto Pushkar Lake ghats and avoid photographing bathers without consent.",
      "Book stays in Pushkar or Ajmer well ahead during Kartik Purnima week.",
    ],
    venues: [
      { name: "Pushkar Fairground & Lake Ghats", city: "Pushkar", state: "Rajasthan", note: "Livestock grounds and evening aarti" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-11-08",
        endDate: "2027-11-14",
        status: "unconfirmed_lunar",
        sources: ["Kartik Purnima panchang estimate"],
        freshness: "2026-12-18",
        uncertaintyNote: "Fair dates follow the Kartik lunar fortnight; confirm Rajasthan Tourism's official schedule.",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
  baisakhi: {
    key: "baisakhi",
    calendarSystem: "solar_regional",
    localityScope: "state",
    significance:
      "Punjabi spring harvest festival and commemoration of the 1699 founding of the Khalsa.",
    regionalFoods: ["Kada prasad", "Langar meal", "Makki di roti", "Lassi"],
    etiquette: [
      "Cover your head, remove footwear, and wash hands before entering a gurdwara complex.",
    ],
    venues: [
      { name: "Harmandir Sahib (Golden Temple)", city: "Amritsar", state: "Punjab", note: "Kirtan and community langar" },
      { name: "Takht Sri Kesgarh Sahib", city: "Anandpur Sahib", state: "Punjab", note: "Historic Khalsa celebrations" },
    ],
    occurrences: [
      {
        year: 2027,
        startDate: "2027-04-14",
        endDate: "2027-04-14",
        status: "confirmed",
        sources: ["Nanakshahi / solar calendar (13–14 April)"],
        freshness: "2026-12-18",
      },
    ],
    guideSource: "Aaroh curated festival guide",
    reviewedAt: "2026-12-18",
  },
};

function normaliseKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Merges a catalog Festival row with curated cultural and occurrence metadata.
 * Unknown facts remain explicitly unknown — never fabricated.
 */
export function resolveFestivalGuide(festival: Festival): ResolvedFestivalGuide {
  const profile = PROFILES[normaliseKey(festival.name)] ?? null;

  const localityScope: "city" | "state" | "national" =
    profile?.localityScope ?? (festival.isNational ? "national" : "state");

  const sources: string[] = [];
  if (festival.source) sources.push(festival.source);
  if (profile?.guideSource && !sources.includes(profile.guideSource)) {
    sources.push(profile.guideSource);
  }
  for (const occ of profile?.occurrences ?? []) {
    for (const s of occ.sources) {
      if (!sources.includes(s)) sources.push(s);
    }
  }
  if (!sources.length) sources.push("Aaroh festival catalog (seasonal month only)");

  const freshness =
    festival.updatedAt?.slice(0, 10) ?? profile?.reviewedAt ?? null;

  const uncertaintyNotes: string[] = [];
  if (!profile?.occurrences.length) {
    uncertaintyNotes.push(
      "Only the usual seasonal month is on file. Exact dates shift each year — confirm locally before fixing travel."
    );
  } else {
    for (const occ of profile.occurrences) {
      if (occ.uncertaintyNote && !uncertaintyNotes.includes(occ.uncertaintyNote)) {
        uncertaintyNotes.push(occ.uncertaintyNote);
      }
    }
  }
  if (localityScope === "national") {
    uncertaintyNotes.push(
      "Pan-India celebration: local customs, public processions, and open hours vary widely by city."
    );
  } else if (localityScope === "state") {
    uncertaintyNotes.push(
      `Statewide celebration${festival.stateName ? ` in ${festival.stateName}` : ""}: intensity and public events differ across cities and towns.`
    );
  }

  return {
    festival,
    calendarSystem: profile?.calendarSystem ?? "seasonal_window",
    localityScope,
    significance: profile?.significance ?? festival.description ?? null,
    traditions: festival.traditions ?? null,
    regionalFoods: profile?.regionalFoods ?? [],
    etiquette: profile?.etiquette ?? [],
    venues: profile?.venues ?? [],
    occurrences: profile?.occurrences ?? [],
    accessEvidence: profile?.accessEvidence ?? DEFAULT_ACCESS_EVIDENCE,
    sources,
    freshness,
    uncertaintyNotes,
  };
}
