import type { HistoryEntry, Place, PlaceVideo, Story } from "../services/contracts";

export type SceneKind =
  | "beginnings"
  | "people"
  | "turning_point"
  | "transformation"
  | "then_now"
  | "surviving_details"
  | "related_discoveries";

export const SCENE_LABELS: Record<SceneKind, string> = {
  beginnings: "Beginnings",
  people: "People",
  turning_point: "Turning point",
  transformation: "Transformation",
  then_now: "Then & now",
  surviving_details: "Surviving details",
  related_discoveries: "Related discoveries",
};

export interface SceneMedia {
  uri?: string;
  curatedId?: string;
  caption: string;
  credit?: string;
  license?: string;
  isReconstruction?: boolean;
}

export interface StorySourceItem {
  id: string;
  title: string;
  kind:
    | "catalog_place"
    | "catalog_history"
    | "external_reference"
    | "archival_photo"
    | "reconstruction"
    | "ai_narration";
  url?: string;
  route?: string;
  detail?: string;
}

export interface ContextualQuestion {
  id: string;
  prompt: string;
  route: "/ask-bharat" | "/place-hub" | "/story";
  params: Record<string, string>;
  note?: string;
}

export interface StoryScene {
  id: string;
  kind: SceneKind;
  label: string;
  title: string;
  body: string;
  caption: string;
  media?: SceneMedia;
}

export interface StoryDeck {
  id: string;
  title: string;
  subtitle?: string;
  scopeLabel: string;
  grounded: boolean;
  notice?: string | null;
  scenes: StoryScene[];
  transcript: string;
  sources: StorySourceItem[];
  questions: ContextualQuestion[];
  placeId?: string | null;
  placeName?: string | null;
  stateName?: string | null;
  cityName?: string | null;
  audioUrl?: string | null;
  isShortTruthful: boolean;
}

export interface CuratedMediaRef {
  id: string;
  place: string;
  state: string;
  author: string;
  license: string;
  sourceUrl: string;
}

export interface SceneEnrichmentInput {
  beginningsNote?: string;
  peopleNote?: string;
  turningPointNote?: string;
  transformationNote?: string;
  survivingDetailsNote?: string;
  sourceTitle: string;
  sourceUrl?: string;
}

export function formatHistoryYear(year: number | null, era: string | null): string {
  const date = year == null ? null : year < 0 ? `${-year} BCE` : String(year);
  const period = era ? `${era[0].toUpperCase()}${era.slice(1)} era` : null;
  return [date, period].filter(Boolean).join(" · ");
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function isRajasthanScope(stateName?: string | null, cityName?: string | null): boolean {
  const s = (stateName ?? "").trim().toLowerCase();
  const c = (cityName ?? "").trim().toLowerCase();
  return s === "rajasthan" || ["jaipur", "udaipur", "jodhpur", "jaisalmer", "bikaner", "pushkar"].includes(c);
}

function isPuneScope(cityName?: string | null, placeName?: string | null): boolean {
  const c = (cityName ?? "").trim().toLowerCase();
  const p = (placeName ?? "").trim().toLowerCase();
  return c === "pune" || /shaniwar wada|kasba|ganeshotsav|misal/.test(p);
}

/**
 * Contextual questions stay strictly grounded in the story's real geography.
 * Rajasthan reviewed Ask Bharat topics (Teej, Kalbelia) only surface for
 * Rajasthan/Jaipur contexts; other regions route to local Sthanik Gyaan or
 * region-scoped Ask Bharat without misattributing Rajasthan traditions.
 */
export function buildContextualQuestions(input: {
  stateName?: string | null;
  cityName?: string | null;
  placeName?: string | null;
}): ContextualQuestion[] {
  const stateName = input.stateName?.trim() || "";
  const cityName = input.cityName?.trim() || "";
  const placeName = input.placeName?.trim() || "";
  const subject = placeName || cityName || stateName;
  if (!subject) return [];

  const questions: ContextualQuestion[] = [];

  if (cityName || placeName) {
    const hubParams: Record<string, string> = {
      city: cityName || stateName || subject,
      tab: "chat",
    };
    if (placeName) hubParams.place = placeName;
    if (stateName) hubParams.destination = stateName;
    questions.push({
      id: "sthanik-gyaan-context",
      prompt: `Ask Sthanik Gyaan about ${placeName || cityName}`,
      route: "/place-hub",
      params: hubParams,
      note: "AI local guide scoped to this place; verify practical details on site.",
    });
  }

  if (isRajasthanScope(stateName, cityName)) {
    questions.push({
      id: "ask-bharat-rajasthan",
      prompt: `Ask Bharat about Teej & Kalbelia in ${cityName || "Rajasthan"}`,
      route: "/ask-bharat",
      params: {
        city: cityName || "Rajasthan",
        ...(placeName ? { place: placeName } : {}),
      },
      note: "Reviewed cultural answers with verified citations.",
    });
  } else if (isPuneScope(cityName, placeName)) {
    questions.push({
      id: "ask-bharat-pune",
      prompt: `Ask Bharat about ${placeName || "Pune"} heritage & customs`,
      route: "/ask-bharat",
      params: {
        city: "Pune",
        ...(placeName ? { place: placeName } : {}),
      },
      note: "Reviewed Pune cultural answers with verified citations.",
    });
  } else if (stateName) {
    questions.push({
      id: "state-story-context",
      prompt: `Hear the regional story of ${stateName}`,
      route: "/story",
      params: { state: stateName },
      note: `Opens ${stateName} narration and catalog sources.`,
    });
  }

  return questions;
}

export interface RelatedTextileLink {
  label: string;
  garment?: string;
  state?: string;
}

/** Maps a story's state to a verified Threads of India regional garment or collection. */
export function relatedTextileForState(stateName?: string | null): RelatedTextileLink | null {
  const s = (stateName ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "uttar pradesh") {
    return {
      label: "Related textiles · Banarasi & Uttar Pradesh weaves",
      garment: "banarasi-saree",
      state: "Uttar Pradesh",
    };
  }
  if (s === "tamil nadu") {
    return {
      label: "Related textiles · Kanjeevaram silk",
      garment: "kanjeevaram-saree",
      state: "Tamil Nadu",
    };
  }
  if (s === "rajasthan" || s === "gujarat") {
    return {
      label: "Related textiles · Bandhani & western crafts",
      garment: "bandhani",
      state: "Rajasthan & Gujarat",
    };
  }
  if (s === "assam") {
    return {
      label: "Related textiles · Mekhela Chador",
      garment: "mekhela-chador",
      state: "Assam",
    };
  }
  if (s === "punjab") {
    return {
      label: "Related textiles · Phulkari embroidery",
      garment: "phulkari",
      state: "Punjab",
    };
  }
  return { label: `Related regional textiles · Threads of India` };
}

function buildPlaceVisitDetails(place?: Place | null): string | null {
  if (!place) return null;
  const parts: string[] = [];
  if (place.cityName || place.stateName) {
    parts.push(`Location: ${[place.cityName, place.stateName].filter(Boolean).join(", ")}.`);
  }
  if (place.timings) {
    parts.push(`Listed opening hours: ${place.timings}.`);
  }
  if (place.entryFee != null) {
    parts.push(
      place.entryFee === 0
        ? "Listed entry fee: Free."
        : `Listed entry fee: ₹${place.entryFee.toLocaleString("en-IN")}.`
    );
  }
  return parts.length ? parts.join(" ") : null;
}

/**
 * Builds a truthful 5–7 scene deck when sourced material supports it,
 * or preserves a shorter truthful story (1–4 scenes) when evidence is sparse.
 * Never invents scenes, dates, quotes, or media.
 */
export function buildHistoryEntryDeck(input: {
  entry: HistoryEntry;
  place?: Place | null;
  relatedEntries?: HistoryEntry[];
  curated?: CuratedMediaRef | null;
  enrichment?: SceneEnrichmentInput | null;
  hasArchivalComparison?: boolean;
}): StoryDeck {
  const { entry, place, relatedEntries = [], curated, enrichment, hasArchivalComparison } = input;
  const dateLabel = formatHistoryYear(entry.year, entry.era);
  const placeName = entry.placeName ?? place?.name ?? null;
  const stateName = place?.stateName ?? curated?.state ?? null;
  const cityName = place?.cityName ?? null;

  const baseMedia: SceneMedia | undefined = curated
    ? {
        curatedId: curated.id,
        caption: `${curated.place} · ${curated.state}`,
        credit: curated.author,
        license: curated.license,
      }
    : entry.mediaUrl
      ? {
          uri: entry.mediaUrl,
          caption: placeName ? `${entry.eventTitle} · ${placeName}` : entry.eventTitle,
        }
      : place?.images?.[0]
        ? {
            uri: place.images[0],
            caption: place.name,
            credit: place.attribution?.imageCredit ?? undefined,
          }
        : undefined;

  const scenes: StoryScene[] = [];
  const description = entry.description?.trim() || "";
  const brief = place?.historyBrief?.trim() || "";
  const descSentences = splitSentences(description);

  // 1. Beginnings
  const beginningsText = [
    enrichment?.beginningsNote,
    !enrichment?.beginningsNote ? description : null,
    !enrichment?.beginningsNote && !description && brief ? brief : null,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  if (beginningsText || dateLabel) {
    scenes.push({
      id: `${entry.id}-beginnings`,
      kind: "beginnings",
      label: SCENE_LABELS.beginnings,
      title: dateLabel ? `${entry.eventTitle} (${dateLabel})` : entry.eventTitle,
      body:
        beginningsText ||
        `${entry.eventTitle} is recorded in the Aaroh historical timeline without an extended narrative yet.`,
      caption: dateLabel
        ? `${SCENE_LABELS.beginnings} · ${dateLabel}`
        : `${SCENE_LABELS.beginnings} · ${entry.eventTitle}`,
      media: baseMedia,
    });
  }

  // 2. People (only when supported by sourced enrichment)
  if (enrichment?.peopleNote) {
    scenes.push({
      id: `${entry.id}-people`,
      kind: "people",
      label: SCENE_LABELS.people,
      title: placeName ? `Patrons & makers of ${placeName}` : "Key historical figures",
      body: enrichment.peopleNote,
      caption: `${SCENE_LABELS.people} · ${enrichment.sourceTitle}`,
      media: baseMedia,
    });
  }

  // 3. Turning point (only when distinct sourced turning point or multi-sentence + brief material exists)
  const turningBody =
    enrichment?.turningPointNote ??
    (description && descSentences.length >= 2 && brief ? descSentences.slice(1).join(" ") : null);
  if (turningBody) {
    scenes.push({
      id: `${entry.id}-turning`,
      kind: "turning_point",
      label: SCENE_LABELS.turning_point,
      title: "Historical turning point",
      body: turningBody,
      caption: `${SCENE_LABELS.turning_point} · ${entry.eventTitle}`,
      media: baseMedia,
    });
  }

  // 4. Transformation (from related timeline entries or sourced enrichment)
  const otherEvents = relatedEntries.filter((item) => item.id !== entry.id);
  const timelineShiftText = otherEvents
    .slice(0, 3)
    .map((item) => {
      const when = formatHistoryYear(item.year, item.era);
      return `${when ? `${when}: ` : ""}${item.eventTitle}${item.description ? ` — ${item.description}` : ""}`;
    })
    .join(" ");
  const transformationBody = [enrichment?.transformationNote, timelineShiftText]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (transformationBody) {
    scenes.push({
      id: `${entry.id}-transformation`,
      kind: "transformation",
      label: SCENE_LABELS.transformation,
      title: "Across the centuries",
      body: transformationBody,
      caption: `${SCENE_LABELS.transformation} · ${otherEvents.length ? `${otherEvents.length} linked timeline events` : placeName ?? entry.eventTitle}`,
      media: baseMedia,
    });
  }

  // 5. Then & now (only when archival comparison exists, e.g. Taj Mahal)
  if (hasArchivalComparison) {
    scenes.push({
      id: `${entry.id}-then-now`,
      kind: "then_now",
      label: SCENE_LABELS.then_now,
      title: `${placeName ?? "Monument"} · Archival vs contemporary view`,
      body: "Compare the c. 1890–1900 Detroit Publishing Co. photochrom with the 2016 photograph. Notice how the gardens transitioned from dense orchards to open lawns while the marble silhouette endured.",
      caption: "Archival c. 1890–1900 (Public domain) vs Contemporary 2016 view",
      media: baseMedia,
    });
  }

  // 6. Surviving details (from place catalog facts or sourced enrichment)
  const visitDetails = buildPlaceVisitDetails(place);
  const survivingParts = [
    enrichment?.survivingDetailsNote,
    brief && enrichment?.beginningsNote ? brief : null,
    !enrichment?.survivingDetailsNote && !enrichment?.beginningsNote && brief && description ? brief : null,
    visitDetails,
  ].filter(Boolean);
  if (survivingParts.length) {
    scenes.push({
      id: `${entry.id}-surviving`,
      kind: "surviving_details",
      label: SCENE_LABELS.surviving_details,
      title: placeName ? `What stands today at ${placeName}` : "Surviving heritage",
      body: survivingParts.join(" "),
      caption: `${SCENE_LABELS.surviving_details} · ${[cityName, stateName].filter(Boolean).join(", ") || "Catalog record"}`,
      media: baseMedia,
    });
  }

  // 7. Related discoveries (only if we have a linked place, region, or related events)
  if (entry.placeId || place || otherEvents.length > 0) {
    const discoveryLines: string[] = [];
    if (place) {
      discoveryLines.push(
        `Explore ${place.name}${cityName ? ` in ${cityName}` : ""}${stateName ? `, ${stateName}` : ""} for directions, nearby places, and visitor facts.`
      );
    } else if (entry.placeId) {
      discoveryLines.push(`Open ${placeName ?? "this monument"} in the Aaroh place guide.`);
    }
    if (otherEvents.length) {
      discoveryLines.push(
        `Connected events: ${otherEvents
          .slice(0, 3)
          .map((e) => e.eventTitle)
          .join(", ")}.`
      );
    }
    scenes.push({
      id: `${entry.id}-related`,
      kind: "related_discoveries",
      label: SCENE_LABELS.related_discoveries,
      title: "Continue exploring",
      body: discoveryLines.join(" "),
      caption: `${SCENE_LABELS.related_discoveries} · ${placeName ?? "Aaroh catalog"}`,
      media: baseMedia,
    });
  }

  // Build transparent sources list
  const sources: StorySourceItem[] = [
    {
      id: `history-${entry.id}`,
      title: `Aaroh timeline: ${entry.eventTitle}`,
      kind: "catalog_history",
      detail: dateLabel || "Catalog historical entry",
    },
  ];
  if (place) {
    sources.push({
      id: `place-${place.id}`,
      title: place.name,
      kind: "catalog_place",
      route: `/destination/${place.id}`,
      detail: [place.cityName, place.stateName].filter(Boolean).join(" · ") || "Catalog place",
    });
    if (place.attribution?.url || place.wikipediaUrl) {
      sources.push({
        id: `wiki-${place.id}`,
        title: place.attribution?.text || `Wikipedia: ${place.name}`,
        kind: "external_reference",
        url: place.attribution?.url || place.wikipediaUrl || undefined,
        detail: place.attribution?.license ? `License: ${place.attribution.license}` : undefined,
      });
    }
  }
  if (curated) {
    sources.push({
      id: `photo-${curated.id}`,
      title: `Photograph: ${curated.place} (${curated.author})`,
      kind: "archival_photo",
      url: curated.sourceUrl,
      detail: curated.license,
    });
  }
  if (enrichment) {
    sources.push({
      id: `enrichment-${entry.id}`,
      title: enrichment.sourceTitle,
      kind: "external_reference",
      url: enrichment.sourceUrl,
      detail: "Reviewed historical summary",
    });
  }

  const transcript = scenes.map((sc) => `${sc.label}: ${sc.title}\n${sc.body}`).join("\n\n");
  const scopeLabel = [cityName, stateName].filter(Boolean).join(" · ") || "India timeline";

  return {
    id: `history:${entry.id}`,
    title: entry.eventTitle,
    subtitle: [dateLabel, placeName].filter(Boolean).join(" · ") || undefined,
    scopeLabel,
    grounded: true,
    notice: null,
    scenes: scenes.slice(0, 7),
    transcript,
    sources,
    questions: buildContextualQuestions({ stateName, cityName, placeName }),
    placeId: entry.placeId,
    placeName,
    stateName,
    cityName,
    audioUrl: null,
    isShortTruthful: scenes.length < 5,
  };
}

/**
 * Builds a visual story deck for a state story (/story?state=...).
 * Strictly honors `story.grounded`: ungrounded AI stories remain short & clearly
 * marked without fabricating historical scenes or sources.
 */
export function buildStateStoryDeck(input: {
  story: Story;
  places?: Place[];
  historyEntries?: HistoryEntry[];
  videos?: PlaceVideo[];
}): StoryDeck {
  const { story, places = [], historyEntries = [], videos = [] } = input;
  const paragraphs = splitParagraphs(story.narration);
  const grounded = Boolean(story.grounded && story.sources?.length);
  const primaryPlace =
    places.find((p) => p.name.toLowerCase() === story.monument?.toLowerCase()) ??
    places[0] ??
    null;

  const scenes: StoryScene[] = [];

  if (!grounded) {
    // Ungrounded AI narration: keep concise and explicitly marked; never pad.
    const chunks = paragraphs.length ? paragraphs.slice(0, 3) : [story.narration.trim()];
    chunks.forEach((chunk, idx) => {
      scenes.push({
        id: `story-${story.state}-ungrounded-${idx}`,
        kind: idx === 0 ? "beginnings" : idx === 1 ? "turning_point" : "related_discoveries",
        label:
          idx === 0
            ? SCENE_LABELS.beginnings
            : idx === 1
              ? SCENE_LABELS.turning_point
              : SCENE_LABELS.related_discoveries,
        title: idx === 0 ? story.title : `${story.monument || story.state} · Part ${idx + 1}`,
        body: chunk,
        caption: "AI narration without verified catalog sources",
      });
    });
  } else {
    const placeMedia: SceneMedia | undefined = primaryPlace?.images?.[0]
      ? {
          uri: primaryPlace.images[0],
          caption: primaryPlace.name,
          credit: primaryPlace.attribution?.imageCredit ?? undefined,
        }
      : undefined;

    const p0 = paragraphs[0] || splitSentences(story.narration).slice(0, 2).join(" ");
    if (p0) {
      scenes.push({
        id: `story-${story.state}-beginnings`,
        kind: "beginnings",
        label: SCENE_LABELS.beginnings,
        title: story.title,
        body: p0,
        caption: `${story.state} · ${story.monument || "Regional story"}`,
        media: placeMedia,
      });
    }

    if (paragraphs[1]) {
      scenes.push({
        id: `story-${story.state}-people`,
        kind: "people",
        label: SCENE_LABELS.people,
        title: `Heritage of ${story.monument || story.state}`,
        body: paragraphs[1],
        caption: `${SCENE_LABELS.people} · ${story.state}`,
        media: placeMedia,
      });
    }

    if (paragraphs[2] || historyEntries[0]) {
      const h0 = historyEntries[0];
      const body =
        paragraphs[2] ||
        `${formatHistoryYear(h0.year, h0.era)}: ${h0.eventTitle}${h0.description ? ` — ${h0.description}` : ""}`;
      scenes.push({
        id: `story-${story.state}-turning`,
        kind: "turning_point",
        label: SCENE_LABELS.turning_point,
        title: h0?.eventTitle ?? `Turning point in ${story.state}`,
        body,
        caption: `${SCENE_LABELS.turning_point} · ${story.state}`,
        media: placeMedia,
      });
    }

    if (paragraphs[3] || historyEntries.length > 1) {
      const hRest = historyEntries.slice(1, 3);
      const body =
        paragraphs[3] ||
        hRest
          .map((h) => `${formatHistoryYear(h.year, h.era)}: ${h.eventTitle}`)
          .join(" · ");
      scenes.push({
        id: `story-${story.state}-transformation`,
        kind: "transformation",
        label: SCENE_LABELS.transformation,
        title: `How ${story.state} evolved`,
        body,
        caption: `${SCENE_LABELS.transformation} · Catalog timeline`,
        media: placeMedia,
      });
    }

    if (primaryPlace) {
      const detailText = [
        primaryPlace.historyBrief,
        buildPlaceVisitDetails(primaryPlace),
      ]
        .filter(Boolean)
        .join(" ");
      if (detailText) {
        scenes.push({
          id: `story-${story.state}-surviving`,
          kind: "surviving_details",
          label: SCENE_LABELS.surviving_details,
          title: `Visiting ${primaryPlace.name}`,
          body: detailText,
          caption: `${SCENE_LABELS.surviving_details} · ${primaryPlace.cityName ?? story.state}`,
          media: placeMedia,
        });
      }
    }

    if (story.sources?.length || places.length || videos.length) {
      const extraParts: string[] = [];
      if (places.length) {
        extraParts.push(
          `Catalog places in ${story.state}: ${places
            .slice(0, 4)
            .map((p) => p.name)
            .join(", ")}.`
        );
      }
      if (videos.length) {
        extraParts.push(`${videos.length} curated landmark film${videos.length === 1 ? "" : "s"} available.`);
      }
      if (extraParts.length) {
        scenes.push({
          id: `story-${story.state}-related`,
          kind: "related_discoveries",
          label: SCENE_LABELS.related_discoveries,
          title: `More across ${story.state}`,
          body: extraParts.join(" "),
          caption: `${SCENE_LABELS.related_discoveries} · ${story.state}`,
          media: placeMedia,
        });
      }
    }
  }

  const sources: StorySourceItem[] = (story.sources ?? []).map((src) => ({
    id: `${src.type}-${src.id}`,
    title: src.title,
    kind: src.type === "place" ? "catalog_place" : "catalog_history",
    route: src.type === "place" ? `/destination/${src.id}` : `/history/${src.id}`,
  }));
  sources.push({
    id: `ai-story-${story.state}`,
    title: grounded ? "AI narration grounded in catalog sources" : "AI narration (ungrounded)",
    kind: "ai_narration",
    detail: story.notice ?? undefined,
  });

  const transcript = scenes.map((sc) => `${sc.label}: ${sc.title}\n${sc.body}`).join("\n\n");

  return {
    id: `story:${story.state.toLowerCase()}`,
    title: story.title,
    subtitle: story.monument || story.state,
    scopeLabel: story.state,
    grounded,
    notice: story.notice ?? null,
    scenes: scenes.slice(0, 7),
    transcript,
    sources,
    questions: buildContextualQuestions({
      stateName: story.state,
      cityName: primaryPlace?.cityName,
      placeName: primaryPlace?.name ?? story.monument,
    }),
    placeId: primaryPlace?.id ?? null,
    placeName: primaryPlace?.name ?? story.monument ?? null,
    stateName: story.state,
    cityName: primaryPlace?.cityName ?? null,
    audioUrl: story.audioUrl,
    isShortTruthful: scenes.length < 5,
  };
}

/**
 * Deterministically picks one daily local (or all-India fallback) history entry
 * without letting statewide/national entries masquerade as local city history.
 */
export function selectDailyHistory(
  entries: HistoryEntry[],
  date: Date,
  options?: {
    preferredState?: string | null;
    localPlaceIds?: Set<string>;
  }
): { entry: HistoryEntry; scope: "local" | "india"; scopeLabel: string } | null {
  if (!entries.length) return null;
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const localIds = options?.localPlaceIds;
  const preferredState = options?.preferredState?.trim();

  if (preferredState && localIds && localIds.size > 0) {
    const localMatches = entries.filter((item) => item.placeId && localIds.has(item.placeId));
    if (localMatches.length > 0) {
      return {
        entry: localMatches[day % localMatches.length],
        scope: "local",
        scopeLabel: `Today in ${preferredState}`,
      };
    }
  }

  return {
    entry: entries[day % entries.length],
    scope: "india",
    scopeLabel: "Today across India",
  };
}

// ---------------------------------------------------------------------------
// Reading progress & resume persistence (preserves corrupt data)
// ---------------------------------------------------------------------------

export const HISTORY_PROGRESS_KEY = "aaroh.history.progress.v1";

export interface StoryProgress {
  storyId: string;
  title: string;
  route: string;
  currentScene: number;
  totalScenes: number;
  completed: boolean;
  updatedAt: string;
}

export interface StorageAdapter {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

function isStoryProgress(value: unknown): value is StoryProgress {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.storyId === "string" &&
    v.storyId.length > 0 &&
    typeof v.title === "string" &&
    typeof v.route === "string" &&
    typeof v.currentScene === "number" &&
    Number.isFinite(v.currentScene) &&
    typeof v.totalScenes === "number" &&
    v.totalScenes >= 1 &&
    typeof v.completed === "boolean" &&
    typeof v.updatedAt === "string"
  );
}

export async function readAllStoryProgress(storage: StorageAdapter): Promise<StoryProgress[]> {
  const raw = await storage.getItem(HISTORY_PROGRESS_KEY);
  if (raw === null || raw === "") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Saved reading progress could not be read; existing data is preserved.");
  }
  if (!Array.isArray(parsed) || !parsed.every(isStoryProgress)) {
    throw new Error("Saved reading progress format is invalid; existing data is preserved.");
  }
  return parsed;
}

export async function getStoryProgressForId(
  storage: StorageAdapter,
  storyId: string
): Promise<StoryProgress | null> {
  const all = await readAllStoryProgress(storage);
  return all.find((item) => item.storyId === storyId) ?? null;
}

export async function getLatestResumeCandidate(
  storage: StorageAdapter
): Promise<StoryProgress | null> {
  const all = await readAllStoryProgress(storage);
  const inProgress = all.filter((item) => !item.completed && item.currentScene > 0);
  if (inProgress.length > 0) return inProgress[0];
  return all[0] ?? null;
}

export async function saveStoryProgress(
  storage: StorageAdapter,
  next: Omit<StoryProgress, "updatedAt"> & { updatedAt?: string }
): Promise<StoryProgress[]> {
  if (!next.storyId.trim() || next.totalScenes < 1) {
    throw new Error("Invalid story progress payload; existing data is preserved.");
  }
  const existing = await readAllStoryProgress(storage);
  const clampedScene = Math.max(0, Math.min(next.totalScenes - 1, Math.floor(next.currentScene)));
  const record: StoryProgress = {
    storyId: next.storyId,
    title: next.title,
    route: next.route,
    currentScene: clampedScene,
    totalScenes: Math.floor(next.totalScenes),
    completed: Boolean(next.completed || clampedScene >= next.totalScenes - 1),
    updatedAt: next.updatedAt ?? new Date().toISOString(),
  };
  const merged = [record, ...existing.filter((item) => item.storyId !== record.storyId)].slice(0, 30);
  await storage.setItem(HISTORY_PROGRESS_KEY, JSON.stringify(merged));
  return merged;
}
