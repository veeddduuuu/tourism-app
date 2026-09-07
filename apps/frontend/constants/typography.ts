/**
 * Typography tokens.
 *
 * The app uses two Google Fonts, loaded once in app/_layout.tsx via
 * `useFonts` from the @expo-google-fonts packages:
 *
 *  - Playfair Display — high-contrast display serif for hero titles and
 *    section headings (gives the heritage/editorial character).
 *  - Plus Jakarta Sans — geometric sans for all body/UI text.
 *
 * Every token falls back to the system font until fonts finish loading,
 * so components never crash or render blank text.
 */
const FONT_FAMILY = {
  /** Display serif — hero slides, screen headings, year badges. */
  display: "PlayfairDisplay_700Bold",
  displayBold: "PlayfairDisplay_800ExtraBold",
  displayItalic: "PlayfairDisplay_600SemiBoldItalic",

  /** Workhorse sans — body copy, labels, buttons. */
  sans: "PlusJakartaSans_400Regular",
  sansMedium: "PlusJakartaSans_500Medium",
  sansSemiBold: "PlusJakartaSans_600SemiBold",
  sansBold: "PlusJakartaSans_700Bold",
  sansExtraBold: "PlusJakartaSans_800ExtraBold",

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
