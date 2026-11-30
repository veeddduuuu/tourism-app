/**
 * Recipe quantity scaling (spec §5.6). Pure functions, no React Native
 * imports, so they can be unit-tested with `node --test`.
 *
 * Recipes carry no servings count, so scaling is a plain multiplier applied
 * to the leading amount of a quantity string:
 *
 *   scaleQuantity("1 1/2 cups", 2)  → { text: "3 cups", scalable: true }
 *   scaleQuantity("2-3 cloves", 0.5) → { text: "1-1 1/2 cloves", scalable: true }
 *   scaleQuantity("to taste", 2)     → { text: "to taste", scalable: false }
 */

/** Multipliers offered in the recipe screen (×½, ×1, ×2, ×3). */
export const RECIPE_MULTIPLIERS = [0.5, 1, 2, 3] as const;
export type RecipeMultiplier = (typeof RECIPE_MULTIPLIERS)[number];

export interface ParsedQuantity {
  /** The amount, or the lower bound of a range like "2-3". */
  min: number;
  /** Upper bound of a range; null for a single amount. */
  max: number | null;
  /** Range separator exactly as written ("-", " to ", "–"); "" when no range. */
  separator: string;
  /** Everything after the amount, verbatim (e.g. " cup", "g", " x 400g tins"). */
  rest: string;
  /** How to print scaled amounts: friendly fractions, or decimals for metric / decimal input. */
  style: "fraction" | "decimal";
}

export interface ScaledQuantity {
  /** Text to show: the scaled quantity, or the original when it can't be scaled. */
  text: string;
  /** False when there was no leading number (e.g. "to taste"), so nothing was scaled. */
  scalable: boolean;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  "½": 1 / 2,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 1 / 4,
  "¾": 3 / 4,
  "⅕": 1 / 5,
  "⅖": 2 / 5,
  "⅗": 3 / 5,
  "⅘": 4 / 5,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
  "⅛": 1 / 8,
  "⅜": 3 / 8,
  "⅝": 5 / 8,
  "⅞": 7 / 8,
};
const UF = Object.keys(UNICODE_FRACTIONS).join("");

// One amount. Order matters: the longest forms are tried first.
//   1½ / 1 ½ · 1 1/2 · 1/2 · ½ · 1,000(.5) · 1.5 / .5 · 12
const AMOUNT = [
  `\\d+\\s*[${UF}]`,
  `\\d+\\s+\\d+\\s*\\/\\s*\\d+`,
  `\\d+\\s*\\/\\s*\\d+`,
  `[${UF}]`,
  `\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?`,
  `\\d*\\.\\d+`,
  `\\d+`,
].join("|");

const QUANTITY_RE = new RegExp(
  `^\\s*(${AMOUNT})(?:(\\s*[-–—]\\s*|\\s+to\\s+)(${AMOUNT}))?`,
  "i"
);

// Weights and volumes read better as decimals ("2.5 g", not "2 1/2 g").
const METRIC_UNIT_RE =
  /^\s*(?:mg|g|gm|gms|grams?|kg|kgs|kilograms?|ml|l|ltr|litres?|liters?|millilitres?|milliliters?)\b/i;

// Friendly fractions a scaled amount may snap to (denominators up to 8).
const FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [1 / 8, "1/8"],
  [1 / 6, "1/6"],
  [1 / 4, "1/4"],
  [1 / 3, "1/3"],
  [3 / 8, "3/8"],
  [1 / 2, "1/2"],
  [5 / 8, "5/8"],
  [2 / 3, "2/3"],
  [3 / 4, "3/4"],
  [5 / 6, "5/6"],
  [7 / 8, "7/8"],
];
const EPSILON = 0.01;

/** Parse a single amount token matched by AMOUNT; NaN when it isn't a number (e.g. "1/0"). */
function parseAmount(token: string): number {
  const t = token.trim();

  const glyph = t.slice(-1);
  if (glyph in UNICODE_FRACTIONS) {
    const whole = t.slice(0, -1).trim();
    return (whole ? Number(whole) : 0) + UNICODE_FRACTIONS[glyph];
  }

  if (t.includes("/")) {
    const [left, denominator] = t.split("/").map((s) => s.trim());
    const parts = left.split(/\s+/);
    const whole = parts.length === 2 ? Number(parts[0]) : 0;
    const numerator = Number(parts[parts.length - 1]);
    const d = Number(denominator);
    if (!d) return NaN;
    return whole + numerator / d;
  }

  return Number(t.replace(/,/g, ""));
}

/**
 * Read the leading amount (or range) of a quantity string. Returns null when
 * the string doesn't start with a number ("to taste", "pinch", "").
 */
export function parseQuantity(text: string): ParsedQuantity | null {
  const match = QUANTITY_RE.exec(text);
  if (!match) return null;

  const [whole, first, separator, second] = match;
  const min = parseAmount(first);
  const max = second !== undefined ? parseAmount(second) : null;
  if (!Number.isFinite(min) || (max !== null && !Number.isFinite(max))) {
    return null;
  }

  const rest = text.slice(match.index + whole.length);
  const decimalInput = /\./.test(first) || (second !== undefined && /\./.test(second));
  const style = decimalInput || METRIC_UNIT_RE.test(rest) ? "decimal" : "fraction";

  return {
    min,
    max,
    separator: max === null ? "" : separator,
    rest,
    style,
  };
}

function trimDecimal(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)));
}

/**
 * Print an amount for a cook: whole numbers as-is, small amounts as friendly
 * fractions ("1 1/2", "3/4"), large or metric amounts as short decimals.
 */
export function formatAmount(
  value: number,
  style: ParsedQuantity["style"] = "fraction"
): string {
  if (!Number.isFinite(value)) return "";

  const rounded = Math.round(value);
  if (Math.abs(value - rounded) < EPSILON) return String(rounded);

  if (style === "decimal" || value >= 10) {
    return trimDecimal(value, value >= 10 ? 1 : 2);
  }

  const whole = Math.floor(value);
  const fraction = value - whole;
  for (const [amount, label] of FRACTIONS) {
    if (Math.abs(fraction - amount) < EPSILON) {
      return whole ? `${whole} ${label}` : label;
    }
  }
  return trimDecimal(value, 2);
}

/**
 * Multiply the leading amount of `text` by `factor`. Text without a leading
 * number is returned unchanged with `scalable: false`; at ×1 the original
 * text is returned untouched.
 */
export function scaleQuantity(text: string, factor: number): ScaledQuantity {
  const original = text.trim();
  const parsed = parseQuantity(original);
  if (!parsed) return { text: original, scalable: false };
  if (factor === 1 || !(factor > 0)) return { text: original, scalable: true };

  const min = formatAmount(parsed.min * factor, parsed.style);
  const amount =
    parsed.max === null
      ? min
      : `${min}${parsed.separator}${formatAmount(parsed.max * factor, parsed.style)}`;

  return { text: `${amount}${parsed.rest}`, scalable: true };
}
