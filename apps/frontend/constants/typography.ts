/**
 * Typography tokens.
 *
 * Spec §4.2 typography: Noto Sans and Noto Serif Devanagari, loaded once in
 * app/_layout.tsx via `useFonts` from the @expo-google-fonts packages:
 *
 *  - Noto Serif Devanagari — display serif for hero titles and section
 *    headings. Covers Latin and Devanagari, so Hindi headings render in the
 *    same face.
 *  - Noto Sans — sans for all body/UI text.
 *
 * Every token falls back to the system font until fonts finish loading,
 * so components never crash or render blank text.
 */
const FONT_FAMILY = {
  /** Display serif — hero slides, screen headings, year badges. */
  display: "NotoSerifDevanagari_700Bold",
  displayBold: "NotoSerifDevanagari_800ExtraBold",
  /** Noto Serif Devanagari has no italic; quotes use the sans italic. */
  displayItalic: "NotoSans_500Medium_Italic",

  /** Workhorse sans — body copy, labels, buttons. */
  sans: "NotoSans_400Regular",
  sansMedium: "NotoSans_500Medium",
  sansSemiBold: "NotoSans_600SemiBold",
  sansBold: "NotoSans_700Bold",
  sansExtraBold: "NotoSans_800ExtraBold",

  /** System fallback (used before fonts load / on web). */
  system: undefined,
} as const;

const FONT_SIZE = {
  display: 40,
  hero: 34,
  title: 28,
  heading: 22,
  subHeading: 18,
  body: 15,
  caption: 13,
  small: 12,
  tiny: 10,
};

export { FONT_FAMILY, FONT_SIZE };
export default { family: FONT_FAMILY, size: FONT_SIZE };

export const typeStyles = {
  headline: { fontFamily: "PlayfairDisplay_700Bold", fontSize: 30, lineHeight: 36 },
  section: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 21, lineHeight: 28 },
  action: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 16, lineHeight: 22 },
  body: { fontFamily: FONT_FAMILY.sans, fontSize: 16, lineHeight: 24 },
  secondary: { fontFamily: FONT_FAMILY.sans, fontSize: 14, lineHeight: 20 },
} as const;
