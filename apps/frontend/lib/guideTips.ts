import { DEFAULT_GUIDE_ID, GUIDES, type GuideCharacter } from "../constants/guides";

export const GUIDE_PREFS_KEY = "aaroh.guide-prefs.v1";
export const TIP_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_UNSOLICITED_PER_SESSION = 1;

export type GuideTipKind = "tip" | "feature_preview" | "release_update";

export type GuideContextTag =
  | "all"
  | "no_trip"
  | "upcoming"
  | "active"
  | "completed"
  | "has_saves"
  | "pune";

export interface GuideTipItem {
  id: string;
  kind: GuideTipKind;
  featureId?: string;
  title: string;
  message: string;
  actionLabel?: string;
  /** Route path or "packing" sentinel resolved against savedTripId at runtime. */
  route?: string;
  contextTags: GuideContextTag[];
}

export interface GuidePreferences {
  guideId: string;
  muted: boolean;
  lastUnsolicitedAt: number | null;
  dismissedIds: string[];
  usedFeatureIds: string[];
  cursor: number;
}

export interface GuideSessionState {
  unsolicitedShown: number;
}

export interface GuideTipContext {
  pathname: string;
  formActive?: boolean;
  tripStage?: "no_trip" | "upcoming" | "active" | "completed";
  hasSaves?: boolean;
  destination?: string | null;
  savedTripId?: string | null;
}

export interface GuideStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Curated D15 guide tip, feature preview, and release update catalog.
 * Only routes that exist in the current app are targeted.
 */
export const GUIDE_TIP_CATALOG: readonly GuideTipItem[] = [
  {
    id: "preview-taj-comparison",
    kind: "feature_preview",
    featureId: "monument-time",
    title: "Taj Mahal, then and now",
    message: "Compare archival and contemporary views of the Taj Mahal with attributed notes.",
    actionLabel: "Open comparison",
    route: "/monument-time",
    contextTags: ["all", "no_trip", "upcoming"],
  },
  {
    id: "preview-banarasi-clothing",
    kind: "feature_preview",
    featureId: "wardrobe",
    title: "Banarasi weaving & regional attire",
    message: "Explore regional textile stories and attire previews in Threads of India.",
    actionLabel: "Explore textiles",
    route: "/feature/wardrobe",
    contextTags: ["all", "upcoming", "no_trip"],
  },
  {
    id: "preview-pune-outings",
    kind: "feature_preview",
    featureId: "pune-outings",
    title: "Short outings around Pune",
    message: "Looking for a two-hour, half-day or weekend outing matched to your mood and budget?",
    actionLabel: "Open Short outings",
    route: "/outings?city=Pune",
    contextTags: ["pune", "no_trip", "all"],
  },
  {
    id: "preview-aaroh-trails",
    kind: "feature_preview",
    featureId: "trails",
    title: "Aaroh Trails",
    message: "Walk self-guided heritage, food, cinema, textile and market trails with sourced stops.",
    actionLabel: "Browse trails",
    route: "/trails",
    contextTags: ["all", "upcoming", "no_trip"],
  },
  {
    id: "preview-clustered-saves",
    kind: "feature_preview",
    featureId: "wishlist",
    title: "Revisit your saved places",
    message: "Open your saved places list to keep landmarks ready for your next trip plan.",
    actionLabel: "Open saved places",
    route: "/wishlist",
    contextTags: ["has_saves", "upcoming", "no_trip", "all"],
  },
  {
    id: "preview-potli-packing",
    kind: "feature_preview",
    featureId: "potli",
    title: "Pack with Potli",
    message: "Build a trip packing checklist using your itinerary, cultural context and saved weather outlook.",
    actionLabel: "Open Potli",
    route: "packing",
    contextTags: ["upcoming", "active", "all"],
  },
  {
    id: "preview-post-trip-collage",
    kind: "feature_preview",
    featureId: "safarnama",
    title: "Create a post-trip Safarnama",
    message: "Collect your trip notes, visited stops and photos into a printable Safarnama keepsake.",
    actionLabel: "Open Safarnama",
    route: "/feature/safarnama",
    contextTags: ["completed", "active", "all"],
  },
  {
    id: "tip-before-you-go",
    kind: "tip",
    title: "Before-you-go briefing",
    message: "Review three local phrases, cultural notes, a dish and a practical tip inside your itinerary.",
    actionLabel: "View itinerary",
    route: "/itinerary",
    contextTags: ["upcoming", "active"],
  },
  {
    id: "tip-spending-ledger",
    kind: "tip",
    title: "Track real INR spending",
    message: "Log actual stay, food and transport costs in the Trip spending ledger as you go.",
    actionLabel: "Open ledger",
    route: "/budget",
    contextTags: ["active", "completed", "upcoming"],
  },
  {
    id: "tip-route-order",
    kind: "tip",
    title: "Lock must-keep stops",
    message: "Lock important visits in Edit stops or Route order before rearranging a busy day.",
    actionLabel: "Route order",
    route: "/route-order",
    contextTags: ["upcoming", "active"],
  },
  {
    id: "release-d15-guide",
    kind: "release_update",
    title: "What’s new in your travel guide",
    message: "Choose your guide, mute tips anytime, ask cultural questions in Ask Bharat, or jump straight to trip edits.",
    actionLabel: "Guide preferences",
    route: "/guide-selector",
    contextTags: ["all", "no_trip", "upcoming", "active", "completed"],
  },
];

const SUPPRESSED_ROUTE_PREFIXES = [
  "/trip-preferences",
  "/plan-with-aarohi",
  "/trip-chat",
  "/route-order",
  "/guide-selector",
  "/login",
  "/register",
  "/welcome",
  "/sso-callback",
  "/state-selector",
];

export function defaultGuidePreferences(): GuidePreferences {
  return {
    guideId: DEFAULT_GUIDE_ID,
    muted: false,
    lastUnsolicitedAt: null,
    dismissedIds: [],
    usedFeatureIds: [],
    cursor: 0,
  };
}

function getDefaultStorage(): GuideStorage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function readGuidePreferences(storage: GuideStorage | null = getDefaultStorage()): GuidePreferences {
  const base = defaultGuidePreferences();
  if (!storage) return base;
  try {
    const raw = storage.getItem(GUIDE_PREFS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GuidePreferences>;
    const validGuideId =
      typeof parsed.guideId === "string" && GUIDES.some((g) => g.id === parsed.guideId)
        ? parsed.guideId
        : DEFAULT_GUIDE_ID;
    return {
      guideId: validGuideId,
      muted: Boolean(parsed.muted),
      lastUnsolicitedAt:
        typeof parsed.lastUnsolicitedAt === "number" && Number.isFinite(parsed.lastUnsolicitedAt)
          ? parsed.lastUnsolicitedAt
          : null,
      dismissedIds: Array.isArray(parsed.dismissedIds)
        ? [...new Set(parsed.dismissedIds.filter((id): id is string => typeof id === "string"))]
        : [],
      usedFeatureIds: Array.isArray(parsed.usedFeatureIds)
        ? [...new Set(parsed.usedFeatureIds.filter((id): id is string => typeof id === "string"))]
        : [],
      cursor:
        typeof parsed.cursor === "number" && Number.isInteger(parsed.cursor) && parsed.cursor >= 0
          ? parsed.cursor
          : 0,
    };
  } catch {
    return base;
  }
}

export function writeGuidePreferences(
  prefs: GuidePreferences,
  storage: GuideStorage | null = getDefaultStorage(),
): GuidePreferences {
  if (storage) {
    try {
      storage.setItem(GUIDE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Keep in-memory state usable if storage is unavailable.
    }
  }
  return prefs;
}

export function resolveGuideCharacter(guideId: string): GuideCharacter {
  return GUIDES.find((g) => g.id === guideId) ?? GUIDES[0];
}

export function isSuppressedRoute(pathname: string, formActive = false): boolean {
  if (formActive) return true;
  const clean = (pathname || "").trim().toLowerCase();
  if (!clean) return false;
  return SUPPRESSED_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(prefix + "/"),
  );
}

function contextMatches(tip: GuideTipItem, context: GuideTipContext): number {
  let score = 0;
  const stage = context.tripStage ?? "no_trip";
  if (tip.contextTags.includes(stage)) score += 3;
  if (context.hasSaves && tip.contextTags.includes("has_saves")) score += 2;
  if (context.destination && /pune|maharashtra/i.test(context.destination) && tip.contextTags.includes("pune")) {
    score += 3;
  }
  if (tip.contextTags.includes("all")) score += 1;
  return score;
}

export function eligibleTips(
  prefs: GuidePreferences,
  context: GuideTipContext,
  catalog: readonly GuideTipItem[] = GUIDE_TIP_CATALOG,
): GuideTipItem[] {
  const dismissed = new Set(prefs.dismissedIds);
  const retired = new Set(prefs.usedFeatureIds);
  return catalog
    .filter((tip) => {
      if (dismissed.has(tip.id)) return false;
      if (tip.featureId && retired.has(tip.featureId)) return false;
      // Don't suggest packing link if there is no saved trip and no active trip context on packing route
      if (tip.route === "packing" && !context.savedTripId && context.tripStage === "no_trip") {
        return false;
      }
      return true;
    })
    .map((tip, index) => ({ tip, score: contextMatches(tip, context), index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ tip }) => tip);
}

/**
 * Determine whether an unsolicited tip may appear right now.
 * Enforces: not muted, not suppressed by form/navigation, <= 1 unsolicited tip per session,
 * 24-hour cooldown since last unsolicited tip, and dismissal/retirement history.
 */
export function selectUnsolicitedTip(
  prefs: GuidePreferences,
  session: GuideSessionState,
  context: GuideTipContext,
  now: number = Date.now(),
  catalog: readonly GuideTipItem[] = GUIDE_TIP_CATALOG,
): { tip: GuideTipItem | null; nextPrefs: GuidePreferences; nextSession: GuideSessionState } {
  if (prefs.muted) return { tip: null, nextPrefs: prefs, nextSession: session };
  if (isSuppressedRoute(context.pathname, context.formActive)) {
    return { tip: null, nextPrefs: prefs, nextSession: session };
  }
  if (session.unsolicitedShown >= MAX_UNSOLICITED_PER_SESSION) {
    return { tip: null, nextPrefs: prefs, nextSession: session };
  }
  if (prefs.lastUnsolicitedAt !== null && now - prefs.lastUnsolicitedAt < TIP_COOLDOWN_MS) {
    return { tip: null, nextPrefs: prefs, nextSession: session };
  }

  const candidates = eligibleTips(prefs, context, catalog);
  if (!candidates.length) return { tip: null, nextPrefs: prefs, nextSession: session };

  const picked = candidates[prefs.cursor % candidates.length];
  return {
    tip: picked,
    nextPrefs: {
      ...prefs,
      lastUnsolicitedAt: now,
      cursor: (prefs.cursor + 1) % Math.max(1, candidates.length),
    },
    nextSession: {
      unsolicitedShown: session.unsolicitedShown + 1,
    },
  };
}

/** Manual user-initiated browsing ignores cooldown & mute while respecting dismissals and retired intros. */
export function selectManualTip(
  prefs: GuidePreferences,
  context: GuideTipContext,
  offset = 0,
  catalog: readonly GuideTipItem[] = GUIDE_TIP_CATALOG,
): GuideTipItem | null {
  const candidates = eligibleTips(prefs, context, catalog);
  if (!candidates.length) return null;
  const idx = ((prefs.cursor + offset) % candidates.length + candidates.length) % candidates.length;
  return candidates[idx];
}

export function dismissGuideTip(prefs: GuidePreferences, tipId: string): GuidePreferences {
  if (!tipId || prefs.dismissedIds.includes(tipId)) return prefs;
  return { ...prefs, dismissedIds: [...prefs.dismissedIds, tipId] };
}

export function retireGuideFeature(prefs: GuidePreferences, featureId: string): GuidePreferences {
  if (!featureId || prefs.usedFeatureIds.includes(featureId)) return prefs;
  return { ...prefs, usedFeatureIds: [...prefs.usedFeatureIds, featureId] };
}

export function setGuideMuted(prefs: GuidePreferences, muted: boolean): GuidePreferences {
  return { ...prefs, muted };
}

export function setSelectedGuide(prefs: GuidePreferences, guideId: string): GuidePreferences {
  const resolved = resolveGuideCharacter(guideId);
  return { ...prefs, guideId: resolved.id };
}

export function resetGuideTipHistory(prefs: GuidePreferences): GuidePreferences {
  return {
    ...prefs,
    muted: false,
    lastUnsolicitedAt: null,
    dismissedIds: [],
    usedFeatureIds: [],
    cursor: 0,
  };
}

export function resolveTipRoute(tip: GuideTipItem, savedTripId?: string | null): string | null {
  if (!tip.route) return null;
  if (tip.route === "packing") {
    return savedTripId ? `/packing-list/${savedTripId}` : "/itinerary";
  }
  return tip.route;
}

// Module-scoped session state (resets on app restart; enforces 1 unsolicited tip per session).
let sessionState: GuideSessionState = { unsolicitedShown: 0 };

export function getGuideSessionState(): GuideSessionState {
  return sessionState;
}

export function setGuideSessionState(next: GuideSessionState): void {
  sessionState = next;
}

export function resetGuideSessionForTests(): void {
  sessionState = { unsolicitedShown: 0 };
}
