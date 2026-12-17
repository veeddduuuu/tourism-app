/** Default travel guide palette. Existing dark pages migrate as a unit. */
export const GUIDE = {
  canvas: "#F8F5EE", surface: "#FFFFFF", subtle: "#E7F0EB",
  text: "#182E30", secondary: "#506361", inverse: "#FFFFFF",
  action: "#075B53", pressed: "#06443E", focus: "#075B53",
  accent: "#F4B94F", emphasis: "#994323", line: "#D9E0DA", edge: "#71817D",
  success: "#176342", warning: "#824608", danger: "#A02C32",
} as const;

const legacy = {
  canvas: "#101936", surface: "#18234B", panel: "#23325D", raised: "#2C3B68",
  text: "#FAF7F2", secondary: "#C4CBE1", line: "#465684",
  paper: "#FFF3DC", card: "#FFF8EA", accent: "#FFC84D",
  coral: "#F6AE9A", teal: "#B9DDD1",
} as const;

export const EDITORIAL = {
  ink: legacy.surface, deep: legacy.canvas, panel: legacy.panel, raised: legacy.raised,
  paper: legacy.paper, card: legacy.card, marigold: legacy.accent,
  coral: legacy.coral, teal: legacy.teal, muted: legacy.secondary, border: legacy.line,
} as const;

const BRAND = {
  saffron: "#E8581A",
  green: "#138808",
  navy: "#1A1F5E",
  gold: "#C8922A",
  cream: legacy.text,
} as const;

const COLORS = {
  ...BRAND,
  guide: GUIDE,

  primary: BRAND.saffron,
  /** Fill for buttons with white text: white on brand saffron is only ~3.6:1. */
  primaryStrong: "#C2410C",

  secondary: "#F27C3A",

  accent: BRAND.gold,

  // Layered dark surfaces — background < surface < card < elevated
  background: EDITORIAL.deep,
  surface: EDITORIAL.ink,
  card: EDITORIAL.panel,
  elevated: EDITORIAL.raised,

  white: GUIDE.surface,
  black: "#000000",

  text: BRAND.cream,
  subtitle: EDITORIAL.muted,
  border: EDITORIAL.border,
  borderSoft: "rgba(255,255,255,0.08)",

  success: "#22C55E",
  warning: "#EAB308",
  error: "#EF4444",

  blue: "#2563EB",
  pink: "#EC4899",
  purple: "#8B5CF6",
  teal: "#14B8A6",
  indigo: "#6366F1",
  amber: "#F59E0B",
};

/**
 * Gradient stops. `start`/`end` coordinates vary per use — components pick
 * their own. Keys are named by role, not by hex, so swapping the palette
 * later only touches this file.
 */
const GRADIENTS = {
  /** Primary saffron — CTAs, hero badges, active tab pill. */
  saffron: ["#F27C3A", BRAND.saffron, COLORS.primaryStrong],
  /** Warm ember — festival / celebration surfaces. */
  ember: [BRAND.saffron, "#B4233C"],
  /** Heritage gold — history / timeline accents. */
  heritage: [BRAND.gold, BRAND.saffron],
  /** Royal navy — AI / story features. */
  royal: ["#2E3592", BRAND.navy],
  /** Forest — food / freshness accents. */
  forest: ["#1FA516", BRAND.green],
  /** Deep fade over imagery — transparent → readable scrim. */
  scrimTop: ["transparent", "rgba(9,9,11,0.55)", "rgba(9,9,11,0.95)"],
  scrimBottom: ["rgba(0,0,0,0)", "rgba(0,0,0,0.85)"],
  /** Subtle surface sheen for cards sitting on the dark bg. */
  surface: ["rgba(255,255,255,0.06)", "rgba(255,255,255,0.02)"],
  /** Dusk — story card / ambient panels. */
  dusk: ["#232A78", BRAND.navy],
} as const;

const COLORS_WITH_GRADIENTS = { ...COLORS, gradients: GRADIENTS };

export { BRAND, GRADIENTS };
export default COLORS_WITH_GRADIENTS;
