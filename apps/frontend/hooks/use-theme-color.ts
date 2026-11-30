/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import COLORS from "../constants/colors";
import { useColorScheme } from "./use-color-scheme";

const THEME_COLORS = {
  light: {
    text: COLORS.text,
    background: COLORS.background,
    tint: COLORS.primary,
    icon: COLORS.subtitle,
    tabIconDefault: COLORS.subtitle,
    tabIconSelected: COLORS.primary,
  },
  dark: {
    text: COLORS.text,
    background: COLORS.background,
    tint: COLORS.primary,
    icon: COLORS.subtitle,
    tabIconDefault: COLORS.subtitle,
    tabIconSelected: COLORS.primary,
  },
} as const;

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof THEME_COLORS.light
) {
  const theme = useColorScheme() ?? "light";
  const colorFromProps = props[theme];

  if (colorFromProps) {
    return colorFromProps;
  }

  return THEME_COLORS[theme][colorName];
}
