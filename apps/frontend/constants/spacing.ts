/** 8 px grid (spec §4.2). `xs` is the only half-step, for hairline gaps. */
const SPACING = {
  xs: 4,

  sm: 8,

  md: 16,

  lg: 24,

  xl: 32,

  xxl: 48,
};

/** Minimum touch target (WCAG 2.1 AA / spec §4.2), and the Suvidha size. */
export const TOUCH_TARGET = 44;
export const TOUCH_TARGET_SUVIDHA = 56;

export default SPACING;
