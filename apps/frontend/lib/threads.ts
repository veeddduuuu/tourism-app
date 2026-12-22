import type { Href } from "expo-router";
import type { ShowcaseFeature } from "../constants/showcase";
import type { GarmentReferenceId } from "@aaroh/shared";

export const THREAD_COLOURS = {
  Terracotta: "#BE3D37",
  Forest: "#235F52",
  Indigo: "#283D80",
  Plum: "#8C407C",
} as const;

export const THREAD_SIZES = {
  S: 0.82,
  M: 0.92,
  L: 1,
  XL: 1.09,
} as const;

export const THREAD_PATTERNS = {
  Zari: "zari",
  Phulkari: "phulkari",
  Plain: "plain",
} as const;

export type ThreadColour = keyof typeof THREAD_COLOURS;
export type ThreadSize = keyof typeof THREAD_SIZES;
export type ThreadPattern = keyof typeof THREAD_PATTERNS;

export type OccasionCategory =
  | "Festive & Wedding"
  | "Ceremonial & Temple"
  | "Everyday & Travel";

export type StateFilter =
  | "All"
  | "Uttar Pradesh"
  | "Tamil Nadu"
  | "Maharashtra"
  | "Kerala"
  | "Rajasthan & Gujarat"
  | "Assam"
  | "Punjab"
  | "Across India";

export interface StoryChapter {
  heading: string;
  copy: string;
}

export interface GarmentStory {
  id: GarmentReferenceId;
  name: string;
  state: Exclude<StateFilter, "All">;
  region: string;
  cityHub: string;
  occasion: string;
  occasionCategory: OccasionCategory;
  craft: string;
  fabric: string;
  drapeNotes: string;
  detail: string;
  storyTitle: string;
  storySummary: string;
  storyChapters: StoryChapter[];
  sourceNote: string;
  licensedModelVerified: boolean;
}

export const STATE_FILTERS: readonly StateFilter[] = [
  "All",
  "Uttar Pradesh",
  "Tamil Nadu",
  "Maharashtra",
  "Kerala",
  "Rajasthan & Gujarat",
  "Assam",
  "Punjab",
  "Across India",
];

export const OCCASION_FILTERS: readonly ("All" | OccasionCategory)[] = [
  "All",
  "Festive & Wedding",
  "Ceremonial & Temple",
  "Everyday & Travel",
];

export const GARMENT_STORIES: readonly GarmentStory[] = [
  {
    id: "banarasi-saree",
    name: "Banarasi Saree",
    state: "Uttar Pradesh",
    region: "Uttar Pradesh",
    cityHub: "Varanasi",
    occasion: "Weddings, auspicious ceremonies & evening receptions",
    occasionCategory: "Festive & Wedding",
    craft: "Kadhua & jangla zari brocade handloom",
    fabric: "Silk and zari",
    drapeNotes:
      "Structured silk body with denser metallic zari along the pallu and border, holding crisp pleats.",
    detail: "Banarasi weaving is associated with Varanasi and rich brocade traditions.",
    storyTitle: "Varanasi’s Living Brocade Looms",
    storySummary:
      "Woven along Varanasi’s lanes on pit and throw-shuttle looms, Banarasi sarees pair luminous silk with floral and architectural motifs in metallic zari.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Varanasi’s silk brocade workshops draw on centuries of drawloom and jacquard weaving, where master weavers translate graph-paper patterns (naksha) thread by thread.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Kadhua brocade inserts supplementary gold or silver-toned weft threads individually per motif, creating vine scrolls (jangla), mango motifs (kairi) and delicate floral butis.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Chosen across North and East India for bridal trousseaus and milestone gatherings; weights range from sheer organza-like kora to heirloom katan silk.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · craft details vary by workshop and loom.",
    licensedModelVerified: false,
  },
  {
    id: "kanjeevaram-saree",
    name: "Kanjeevaram Saree",
    state: "Tamil Nadu",
    region: "Tamil Nadu",
    cityHub: "Kanchipuram",
    occasion: "Temple weddings, classical recitals & major festivals",
    occasionCategory: "Ceremonial & Temple",
    craft: "Korvai three-shuttle interlocking silk weave",
    fabric: "Silk",
    drapeNotes:
      "Heavier three-ply mulberry silk with a distinct contrast border joined tightly to the body.",
    detail: "Kanchipuram silk sarees are known for contrasting borders and lustrous woven silk.",
    storyTitle: "Three-Shuttle Silk of Kanchipuram",
    storySummary:
      "In Tamil Nadu’s temple town of Kanchipuram, weavers interlock separate warp colours using three shuttles so the border stays strong for generations.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Woven from dense mulberry silk paired with twisted zari threads, Kanjeevaram weaves grew alongside South Indian temple patronage and festive life.",
      },
      {
        heading: "Motifs & Technique",
        copy: "The korvai technique joins body and contrast border seamlessly while temple spires, yali mythical lions, peacocks and rudraksha beads frame the edges.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Its substantial weight creates broad, architectural folds suited to Pongal, weddings and classical music or dance gatherings.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · weave density varies by count and border.",
    licensedModelVerified: false,
  },
  {
    id: "bandhani",
    name: "Bandhani",
    state: "Rajasthan & Gujarat",
    region: "Gujarat / Rajasthan",
    cityHub: "Jaipur",
    occasion: "Seasonal fairs, monsoon celebrations & bridal rituals",
    occasionCategory: "Festive & Wedding",
    craft: "Hand-knotted resist tie-dye (bandhej)",
    fabric: "Cotton or silk",
    drapeNotes:
      "Lightweight fabric with gentle puckered texture left by thousands of tiny hand-tied resist knots.",
    detail: "Bandhani is a resist tie-dye technique using many small tied points.",
    storyTitle: "Thousands of Tied Dots in Desert Colour",
    storySummary:
      "From Kutch and Jamnagar to Jaipur and Jodhpur, artisans pinch and tie minuscule cloth points before dyeing so tiny pale rings bloom across bright ground.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Derived from the Sanskrit root bandh (to bind), bandhej thrives across Gujarat and Rajasthan in odhnis, safas and sarees.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Clusters of knots form constellations like shikari, chandrakala and ekdali; fabrics are dyed from lightest to deepest shade before unknotting.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Lightweight mull cotton keeps wearers cool in arid heat, while gajji silk variants add sheen for festive evenings.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · regional motifs vary between Kutch and Marwar.",
    licensedModelVerified: false,
  },
  {
    id: "mekhela-chador",
    name: "Mekhela Chador",
    state: "Assam",
    region: "Assam",
    cityHub: "Guwahati",
    occasion: "Bihu festivities, ceremonies & regional cultural gatherings",
    occasionCategory: "Ceremonial & Temple",
    craft: "Handloom Assam silk & geometric extra-weft motifs",
    fabric: "Silk or cotton",
    drapeNotes:
      "Two-piece drape: a cylindrical lower skirt folded into front pleats and a diagonal upper chador.",
    detail: "A two-piece draped ensemble associated with Assamese textile traditions.",
    storyTitle: "Golden Muga & Two-Piece Assamese Drape",
    storySummary:
      "Assamese weavers craft the two-piece mekhela chador in luminous muga, ivory pat and warm eri silks adorned with geometric flora.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Home handlooms remain central across Assam’s Brahmaputra valley, where weaving is a cherished community skill.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Crisp borders feature diamond miri motifs, kaziranga wildlife silhouettes and delicate floral vines woven directly on the loom.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Unlike a single-length saree, the separate cylindrical mekhela simplifies walking and dancing during Rongali Bihu.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · silk type affects sheen and weight.",
    licensedModelVerified: false,
  },
  {
    id: "kurta",
    name: "Kurta",
    state: "Across India",
    region: "Across India",
    cityHub: "Lucknow",
    occasion: "Daily travel, temple visits & casual gatherings",
    occasionCategory: "Everyday & Travel",
    craft: "Tailored straight-cut tunic with regional embroidery",
    fabric: "Cotton, linen or silk",
    drapeNotes:
      "Relaxed vertical silhouette with side vents for airflow and easy movement in warm weather.",
    detail: "A versatile tunic worn in many regional styles and occasions.",
    storyTitle: "An Everyday Silhouette Across Regions",
    storySummary:
      "Adapted across climates from crisp Lucknowi chikankari cottons to handspun khadi, the kurta balances breathable comfort with subtle collar and cuff detail.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Evolving across South and Central Asian tailoring traditions, the kurta became an everyday staple tailored from regional handlooms.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Variations include Lucknavi shadow-work chikan embroidery, hand-block prints from Bagru and textured Bengal jamdani weaves.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Pairs with pyjama, churidar or trousers and works equally well for daytime heritage walks or evening cultural performances.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · cuts and fabrics vary across regions.",
    licensedModelVerified: false,
  },
  {
    id: "sherwani",
    name: "Sherwani",
    state: "Across India",
    region: "North India",
    cityHub: "Delhi",
    occasion: "Weddings, formal receptions & ceremonial evenings",
    occasionCategory: "Festive & Wedding",
    craft: "Structured bandhgala tailoring in jacquard & raw silk",
    fabric: "Brocade or silk",
    drapeNotes:
      "Tailored knee-length coat with firm shoulder and collar structure over slim trousers or churidar.",
    detail: "A long tailored coat often chosen for formal and wedding occasions.",
    storyTitle: "Structured Court Tailoring & Brocade",
    storySummary:
      "Combining a crisp mandarin collar with rich woven silk or textured wool, the sherwani brings formal structure to celebratory occasions.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Developed in nineteenth-century North Indian court centres, the sherwani united buttoned front tailoring with traditional ceremonial textiles.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Fabrics range from matte raw silk and wool suiting to Benarasi kinkhab brocades finished with fabric-covered or metallic buttons.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Often paired with a contrasting stole or safa turban for winter weddings and formal state functions.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · tailoring styles vary by region.",
    licensedModelVerified: false,
  },
  {
    id: "dhoti",
    name: "Dhoti",
    state: "Across India",
    region: "Across India",
    cityHub: "Madurai",
    occasion: "Temple rituals, festivals & traditional ceremonies",
    occasionCategory: "Ceremonial & Temple",
    craft: "Unstitched bordered handloom cotton or silk drape",
    fabric: "Cotton or silk",
    drapeNotes:
      "Unstitched rectangular cloth wrapped around the waist and tucked between the legs or worn tubular.",
    detail: "An unstitched draped garment with many regional tying traditions.",
    storyTitle: "One Unstitched Length, Many Regional Tucks",
    storySummary:
      "Known as veshti in Tamil Nadu, mundu in Kerala and panche in Karnataka, a single length of fine cotton or silk adapts to climate and ceremony.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Among the subcontinent’s oldest documented garments, unstitched lower drapes showcase crisp woven borders without tailoring seams.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Kerala’s ivory kasavu borders gleam with gold zari, while Bengal’s dhuti pairs fine-count muslin with delicate dobby selvedges.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Many South Indian temples welcome traditional unstitched drapes during morning darshan and festival processions.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · local tying styles differ across states.",
    licensedModelVerified: false,
  },
  {
    id: "lehenga-choli",
    name: "Lehenga Choli",
    state: "Rajasthan & Gujarat",
    region: "Rajasthan / across India",
    cityHub: "Udaipur",
    occasion: "Navratri garba, weddings & festive dances",
    occasionCategory: "Festive & Wedding",
    craft: "Gota-patti applique, mirror work & panelled flare",
    fabric: "Embroidered textiles",
    drapeNotes:
      "Full pleated or gored skirt anchored at the waist with a fitted blouse and flowing odhni drape.",
    detail: "A skirt, blouse and drape ensemble with diverse regional embroidery and festive styles.",
    storyTitle: "Mirror Work & Flared Panels of the West",
    storySummary:
      "Built from multi-panelled kalis that swirl effortlessly during folk dances, the lehenga choli spotlights regional mirror work and gota-patti.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "From rural Kathiawari and Marwari ghagras to courtly velvet ensembles, regional skirts were engineered for movement and desert sun.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Shisha mirror discs catch lamp light alongside satin-ribbon gota-patti florals and dense Kutchi chain-stitch embroidery.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Light block-printed cotton skirts serve warm-weather festivals, while heavier brocade suits evening celebrations.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · panel count determines flare and weight.",
    licensedModelVerified: false,
  },
  {
    id: "angarkha",
    name: "Angarkha",
    state: "Rajasthan & Gujarat",
    region: "Rajasthan",
    cityHub: "Jodhpur",
    occasion: "Folk music evenings, desert fairs & heritage travel",
    occasionCategory: "Everyday & Travel",
    craft: "Asymmetric overlapping wrap cut with tie cords",
    fabric: "Cotton or silk",
    drapeNotes:
      "Overlapping front bodice tied at the shoulder and waist with gathered flare from chest to hem.",
    detail: "A wrap-style upper garment with varied regional cuts and fastenings.",
    storyTitle: "The Wrap Tunic Built for Airflow & Movement",
    storySummary:
      "Meaning 'protector of the body', the angarkha overlaps across the chest and fastens with cloth cords instead of buttons for adjustable comfort.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Worn historically by musicians, riders and craftspeople across Rajasthan and Gujarat, the cut adapts easily across sizes.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Gathered kalis below the waist create natural movement, often framed with contrasting piping or fine block-printed cotton.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Breathable mulmul cotton versions remain popular for daytime travel, folk gatherings and warm desert evenings.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · wrap direction varies by local custom.",
    licensedModelVerified: false,
  },
  {
    id: "lungi",
    name: "Lungi",
    state: "Across India",
    region: "South India / Bengal",
    cityHub: "Kochi",
    occasion: "Coastal travel, warm afternoons & everyday comfort",
    occasionCategory: "Everyday & Travel",
    craft: "Yarn-dyed check & stripe handloom cotton",
    fabric: "Cotton",
    drapeNotes:
      "Cylindrical stitched or open cotton wrap knotted at the waist for maximum ventilation.",
    detail: "A wrapped lower garment worn in many local everyday traditions.",
    storyTitle: "Coastal Checks & Breathable Everyday Cotton",
    storySummary:
      "Yarn-dyed cotton lungis across Kerala, Tamil Nadu and Bengal keep travellers cool in humid coastal weather with woven checks and stripes.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Co-operative handlooms and powerlooms across southern and eastern coasts weave durable high-breathability checks.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Pre-dyed warp and weft yarns form crisp madras-style plaids and contrasting end borders that resist fading.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Folded up at the knee for brisk coastal work or worn full-length in shaded courtyards.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · check formal dress codes at heritage sites.",
    licensedModelVerified: false,
  },
  {
    id: "turban-pagri",
    name: "Turban / Pagri",
    state: "Punjab",
    region: "Punjab / Rajasthan",
    cityHub: "Amritsar",
    occasion: "Religious observance, weddings & regional hospitality",
    occasionCategory: "Ceremonial & Temple",
    craft: "Hand-wound voile, malmal & tie-dyed safa cloth",
    fabric: "Woven cloth",
    drapeNotes:
      "Long continuous length of fine cotton or voile wound into overlapping tiers for sun and honour.",
    detail: "Head wraps have distinct regional, cultural and religious meanings; tying traditions vary.",
    storyTitle: "Honour, Identity & Craft in Every Fold",
    storySummary:
      "From the Sikh dastar to Rajasthan’s vibrant leheriya safa, hand-wound head wraps carry deep spiritual, civic and seasonal meaning.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Every community and district has distinct pleat rhythms, crest angles and tail lengths woven from fine full-voile or rubia cotton.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Diagonal wave-dyed leheriya and mothra checks signal seasonal celebrations in Rajasthan, while crisp solid colours distinguish Punjab styles.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Approach pagri traditions with respect: regional styles carry sacred or ceremonial significance rather than casual costume.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · sacred and ceremonial customs differ locally.",
    licensedModelVerified: false,
  },
  {
    id: "phulkari-dupatta",
    name: "Phulkari Dupatta",
    state: "Punjab",
    region: "Punjab",
    cityHub: "Amritsar",
    occasion: "Weddings, Lohri gatherings & festive layering",
    occasionCategory: "Festive & Wedding",
    craft: "Counted-thread darn-stitch silk embroidery on khaddar",
    fabric: "Embroidered cloth",
    drapeNotes:
      "Handspun cotton base richly covered in lustrous floss-silk stitches worked from the reverse side.",
    detail: "Phulkari is associated with floral embroidery and Punjabi textile heritage.",
    storyTitle: "Garden Stitches Worked From the Reverse",
    storySummary:
      "Meaning 'flower work', Punjabi phulkari transforms humble handspun khaddar into glowing fields of marigold, crimson and emerald silk.",
    storyChapters: [
      {
        heading: "Origins & Loom",
        copy: "Traditionally stitched within families for brides and newborns, phulkari turns everyday homespun cotton into heirloom art.",
      },
      {
        heading: "Motifs & Technique",
        copy: "Artisans count warp and weft threads from the back of the cloth using untwisted pat silk thread so geometric petals catch the light.",
      },
      {
        heading: "Wearing & Regional Context",
        copy: "Draped over a simple cotton kurta or salwar suit, a single phulkari dupatta anchors cool-weather festivities.",
      },
    ],
    sourceNote: "Reviewed cultural textile reference · bagh styles cover the full cloth surface.",
    licensedModelVerified: false,
  },
  {
    id: "paithani-saree",
    name: "Paithani Saree",
    state: "Maharashtra",
    region: "Maharashtra",
    cityHub: "Paithan",
    occasion: "Weddings and festive occasions",
    occasionCategory: "Festive & Wedding",
    craft: "Paithani handloom weaving",
    fabric: "Silk and zari",
    drapeNotes: "The woven border and decorated pallu carry the strongest motifs.",
    detail: "A Maharashtra silk saree with a decorative zari border and a richly woven pallu.",
    storyTitle: "Paithani weaving",
    storySummary: "Paithani weaving takes its name from Paithan in Maharashtra.",
    storyChapters: [
      { heading: "Origins", copy: "The textile takes its name from Paithan in Maharashtra." },
      { heading: "Materials", copy: "Traditional Paithani weaving uses silk yarn and zari." },
      { heading: "Details", copy: "The border and pallu carry the saree’s decorative weaving." },
    ],
    sourceNote: "India Handloom Brand · Paithani Saree.",
    licensedModelVerified: false,
  },
  {
    id: "chikankari-kurta",
    name: "Lucknow Chikankari Kurta",
    state: "Uttar Pradesh",
    region: "Lucknow",
    cityHub: "Lucknow",
    occasion: "Everyday and festive wear",
    occasionCategory: "Everyday & Travel",
    craft: "Chikankari hand embroidery",
    fabric: "Cotton",
    drapeNotes: "Light cotton hangs softly so the tonal embroidery remains visible.",
    detail: "A white Lucknow kurta with fine hand embroidery across the front.",
    storyTitle: "Lucknow’s Chikankari",
    storySummary: "Fine stitches give Lucknow’s Chikankari its distinctive texture.",
    storyChapters: [
      { heading: "Place", copy: "Chikankari is associated with Lucknow in Uttar Pradesh." },
      { heading: "Cloth", copy: "The cotton base keeps the kurta light." },
      { heading: "Look closer", copy: "Look for white stitching across the front and along the collar." },
    ],
    sourceNote: "Ada Chikan garment reference.",
    licensedModelVerified: false,
  },
  {
    id: "kasavu-saree",
    name: "Kerala Kasavu Saree",
    state: "Kerala",
    region: "Kerala",
    cityHub: "Thiruvananthapuram",
    occasion: "Festivals and ceremonies",
    occasionCategory: "Festive & Wedding",
    craft: "Kasavu border weaving",
    fabric: "Ivory cloth and gold-toned border",
    drapeNotes: "The gold border traces the pleats and the edge of the pallu.",
    detail: "An ivory Kerala saree with a gold-toned border and a softly draped pallu.",
    storyTitle: "Kerala’s Kasavu Saree",
    storySummary: "A gold border gives Kerala’s ivory Kasavu saree its distinctive outline.",
    storyChapters: [
      { heading: "Place", copy: "The style is associated with Kerala." },
      { heading: "Border", copy: "The gold-toned kasavu frames the ivory fabric." },
      { heading: "Drape", copy: "The edge remains visible along the pleats and over the shoulder." },
    ],
    sourceNote: "Pothys Kerala garment reference.",
    licensedModelVerified: false,
  },
];

export function regionalGarment(state?: string | null, city?: string | null) {
  const region = state?.trim().toLowerCase();
  const locality = city?.trim().toLowerCase();
  if (locality) {
    const local = GARMENT_STORIES.find(garment => garment.state !== "Across India" &&
      garment.cityHub.toLowerCase() === locality &&
      (!region || garment.state.toLowerCase().split(" & ").includes(region)));
    if (local) return local;
  }
  return GARMENT_STORIES.find(garment =>
    garment.state !== "Across India" &&
    (region
      ? garment.state.toLowerCase().split(" & ").includes(region)
      : garment.cityHub.toLowerCase() === locality ||
        (locality === "pune" && garment.state === "Maharashtra")),
  );
}

export function filterGarments(
  stateFilter: StateFilter,
  occasionFilter: "All" | OccasionCategory,
): { garment: GarmentStory; index: number }[] {
  return GARMENT_STORIES.map((garment, index) => ({ garment, index })).filter(
    ({ garment }) =>
      (stateFilter === "All" || garment.state === stateFilter) &&
      (occasionFilter === "All" || garment.occasionCategory === occasionFilter),
  );
}

export function resolveInitialGarmentIndex(param?: string | string[]): number {
  const raw = Array.isArray(param) ? param[0] : param;
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return 0;

  if (/^\d+$/.test(trimmed)) {
    const oneBased = Number(trimmed);
    if (oneBased >= 1 && oneBased <= GARMENT_STORIES.length) return oneBased - 1;
  }

  const byId = GARMENT_STORIES.findIndex((item) => item.id === trimmed);
  if (byId >= 0) return byId;

  const byName = GARMENT_STORIES.findIndex(
    (item) =>
      item.name.toLowerCase() === trimmed ||
      item.name.toLowerCase().includes(trimmed) ||
      item.state.toLowerCase().includes(trimmed),
  );
  return byName >= 0 ? byName : 0;
}

export type VisualModeId = "illustration" | "concept" | "3d" | "personal";

export function resolveVisualMode(mode?: string | string[], alias?: string): VisualModeId {
  const raw = (Array.isArray(mode) ? mode[0] : mode)?.trim().toLowerCase();
  if (raw === "concept" || raw === "3d" || raw === "personal" || raw === "illustration") {
    return raw;
  }
  if (alias === "try-on") return "concept";
  return "illustration";
}

export interface DeviceMediaCapabilities {
  webglSupported: boolean;
  webglLabel: string;
  photoPickerSupported: boolean;
  reducedMotion: boolean;
}

export function detectDeviceCapabilities(reducedMotion: boolean, platformOS?: string): DeviceMediaCapabilities {
  let webglSupported = false;
  let webglLabel = "3D WebGL check unavailable in this environment";
  let photoPickerSupported = platformOS !== undefined && platformOS !== "web";

  if (typeof document !== "undefined" && typeof document.createElement === "function") {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (gl) {
        webglSupported = true;
        webglLabel = "WebGL 3D context available on this browser";
      } else {
        webglLabel = "WebGL 3D rendering unavailable on this browser/device";
      }
    } catch {
      webglLabel = "WebGL 3D rendering unavailable on this browser/device";
    }
    photoPickerSupported = true;
  }

  return {
    webglSupported,
    webglLabel,
    photoPickerSupported,
    reducedMotion,
  };
}

export type CapabilityStatus =
  | "active"
  | "available"
  | "unsupported_device"
  | "unverified_assets"
  | "requires_consent"
  | "unverified_provider";

export interface VisualModeCapability {
  id: VisualModeId;
  title: string;
  shortLabel: string;
  enabled: boolean;
  status: CapabilityStatus;
  statusLabel: string;
  summary: string;
  fallbackNote?: string;
}

export function evaluateTryOnCapabilities(input: {
  garment: GarmentStory;
  capabilities: DeviceMediaCapabilities;
  consentGranted: boolean;
  personalFittingVerified?: boolean;
  city?: string;
}): VisualModeCapability[] {
  const { garment, capabilities, consentGranted, personalFittingVerified = false, city } = input;

  const threeDStatus: CapabilityStatus = !capabilities.webglSupported
    ? "unsupported_device"
    : garment.licensedModelVerified
      ? "available"
      : "unverified_assets";

  const threeDSummary = !capabilities.webglSupported
    ? `${capabilities.webglLabel}. Showing the static educational illustration instead.`
    : garment.licensedModelVerified
      ? `Licensed 3D garment model ready (${capabilities.reducedMotion ? "stepped angle controls for reduced motion" : "rotatable preview"}).`
      : `Licensed 3D garment assets are not yet verified for ${garment.name}. Fabric notes and the educational vector illustration stay active as the static fallback.`;

  const personalStatus: CapabilityStatus = !capabilities.photoPickerSupported
    ? "unsupported_device"
    : !consentGranted
      ? "requires_consent"
      : personalFittingVerified
        ? "available"
        : "unverified_provider";

  const personalSummary = !capabilities.photoPickerSupported
    ? "Local photo picking is unavailable on this device. Educational and regional concept previews remain available."
    : !consentGranted
      ? "Opt in below to hold a local reference photo on this device with session or device retention controls."
      : personalFittingVerified
        ? "Consented personal photo fitting is active."
        : "Your reference photo stays strictly on-device. Automated personal fitting stays disabled until a verified fitting provider and genuine fit tests pass.";

  return [
    {
      id: "illustration",
      title: "Educational Illustration",
      shortLabel: "Educational",
      enabled: true,
      status: "active",
      statusLabel: "Active · Offline ready",
      summary: "Flat vector garment silhouette with colour, pattern and illustration-only scale controls.",
    },
    {
      id: "concept",
      title: "Regional AI Concept",
      shortLabel: "Concept AI",
      enabled: true,
      status: "available",
      statusLabel: city?.trim() ? `Ready · ${city.trim()}` : "Optional · Enter city",
      summary: "External AI illustration of a fictional traveller in regional attire. Uses no camera or personal photo.",
    },
    {
      id: "3d",
      title: "Licensed 3D Garment",
      shortLabel: "3D Preview",
      enabled: threeDStatus === "available",
      status: threeDStatus,
      statusLabel:
        threeDStatus === "unsupported_device"
          ? "Unsupported device · Fallback active"
          : threeDStatus === "available"
            ? "Verified 3D ready"
            : "Requires verified 3D assets",
      summary: threeDSummary,
      fallbackNote: "Static educational illustration remains active above.",
    },
    {
      id: "personal",
      title: "Personal Photo Reference",
      shortLabel: "Personal Photo",
      enabled: personalStatus === "available",
      status: personalStatus,
      statusLabel:
        personalStatus === "unsupported_device"
          ? "Photo picker unavailable"
          : personalStatus === "requires_consent"
            ? "Consent required · Fitting disabled"
            : personalStatus === "available"
              ? "Verified fitting ready"
              : "On-device media · Fitting disabled",
      summary: personalSummary,
      fallbackNote: "No photo is uploaded or simulated as a fit result.",
    },
  ];
}

export type FeatureDispatchTarget =
  | { kind: "suvidha" }
  | { kind: "safarnama" }
  | { kind: "wardrobe"; alias: string }
  | { kind: "redirect"; href: Href }
  | { kind: "not-found"; id: string };

const WARDROBE_ALIASES = new Set(["wardrobe", "try-on", "threads", "threads-of-india"]);

export function resolveFeatureDispatch(
  id: string | string[] | undefined,
  isWeb: boolean,
  showcaseItems: readonly ShowcaseFeature[],
): FeatureDispatchTarget {
  const raw = Array.isArray(id) ? id[0] : id;
  const normalized = raw?.trim() ?? "";

  if (normalized === "suvidha") return { kind: "suvidha" };
  if (normalized === "safarnama") return { kind: "safarnama" };
  if (WARDROBE_ALIASES.has(normalized)) return { kind: "wardrobe", alias: normalized };
  if (normalized === "cinema") return { kind: "redirect", href: "/cinema" };

  const feature = showcaseItems.find(
    (item) => item.id === normalized && (!item.webOnly || isWeb),
  );
  if (feature) return { kind: "redirect", href: feature.route };

  return { kind: "not-found", id: normalized };
}
