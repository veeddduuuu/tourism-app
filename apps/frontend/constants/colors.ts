/**
 * Color system.
 *
 * Base palette: saffron (#FF6B35) on near-black (#09090B) with layered
 * surface elevations. On top of the flat colors sit `gradients` — reusable
 * LinearGradient color stops so cards, heroes and badges share one
 * consistent sense of depth instead of flat fills.
 */
const COLORS = {
  primary: "#FF6B35",

  secondary: "#FF8C42",

  accent: "#FFB703",

  // Layered dark surfaces — background < surface < card < elevated
  background: "#09090B",
  surface: "#141417",
  card: "#1C1C21",
  elevated: "#24242B",

  white: "#FFFFFF",
  black: "#000000",

  text: "#F8FAFC",
  subtitle: "#A1A1AA",
  border: "#3F3F46",
  borderSoft: "rgba(255,255,255,0.08)",

  success: "#22C55E",
  warning: "#EAB308",
  error: "#EF4444",

  blue: "#2563EB",
  green: "#16A34A",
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
  saffron: ["#FF8C42", "#FF6B35", "#F43F5E"],
  /** Warm ember — festival / celebration surfaces. */
  ember: ["#FF6B35", "#D93954"],
  /** Heritage gold — history / timeline accents. */
  heritage: ["#FFB703", "#FF6B35"],
  /** Royal indigo — AI / story features. */
  royal: ["#6366F1", "#8B5CF6"],
  /** Forest — food / freshness accents. */
  forest: ["#10B981", "#059669"],
  /** Deep fade over imagery — transparent → readable scrim. */
  scrimTop: ["transparent", "rgba(9,9,11,0.55)", "rgba(9,9,11,0.95)"],
  scrimBottom: ["rgba(0,0,0,0)", "rgba(0,0,0,0.85)"],
  /** Subtle surface sheen for cards sitting on the dark bg. */
  surface: ["rgba(255,255,255,0.06)", "rgba(255,255,255,0.02)"],
  /** Dusk — story card / ambient panels. */
  dusk: ["#1E3A5F", "#122A4D"],
} as const;

const COLORS_WITH_GRADIENTS = { ...COLORS, gradients: GRADIENTS };

export { GRADIENTS };
export default COLORS_WITH_GRADIENTS;
