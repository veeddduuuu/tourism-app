/**
 * Avatar Expression Model & Semantic Event Mapping
 *
 * Defines the comprehensive expression catalog for Aarohi (the single focused mascot),
 * along with derived activity states, semantic events, and default messaging copy.
 */

// 8 loop animations (GIF) + 14 one-shot emotional expressions (PNG) = 22 total states
export type AvatarExpression =
  // === Core loops (GIF) ===
  | "idle"           // gentle blink/breath loop — default resting state
  | "thinking"       // planning / loading loop — hand on chin, looking up
  | "waving"         // welcome / greeting — one hand wave
  | "talking"        // mouth moving while message visible
  | "celebrating"    // arms up, confetti energy — plan ready, big success
  | "searching"      // looking around, scanning — browsing/filtering
  | "dancing"        // happy wiggle loop — festive moments, celebrations
  | "typing"         // fingers moving — AI generating content

  // === Emotion snapshots (PNG) ===
  | "happy"          // big smile, warm eyes — general positive feedback
  | "confused"       // raised eyebrow, head tilt — error states
  | "pointing"       // directing attention — map, feature highlight
  | "proud"          // chest out, confident smile — trip plan looks great
  | "sleepy"         // droopy eyes, yawn — late night usage, empty states
  | "surprised"      // wide eyes, open mouth — unexpected results
  | "curious"        // leaning forward, interested — exploring new content
  | "encouraging"    // thumbs up, warm smile — form filling, preferences
  | "sad"            // downcast eyes — no results, connection lost
  | "love"           // heart eyes — favouriting, wishlisting
  | "cool"           // sunglasses, confident — adventure/outdoor plans
  | "mindblown"      // head exploding gesture — amazing discovery
  | "grateful"       // namaste pose, humble smile — thank you moments
  | "nervous"        // biting lip, fidgeting — loading taking too long (>10s)
  | "determined";    // focused eyes, clenched fist — retry, try again

/** Set of expressions intended to play as looping GIFs. */
export const GIF_EXPRESSIONS: readonly AvatarExpression[] = [
  "idle",
  "thinking",
  "waving",
  "talking",
  "celebrating",
  "searching",
  "dancing",
  "typing",
] as const;

export function isGifExpression(expression: AvatarExpression): boolean {
  return GIF_EXPRESSIONS.includes(expression);
}

/** Derived macro-status for avatar presence chips and accessibility. */
export type AvatarActivityStatus = "idle" | "thinking" | "success" | "error";

export function expressionToStatus(expr: AvatarExpression): AvatarActivityStatus {
  switch (expr) {
    case "thinking":
    case "searching":
    case "typing":
    case "nervous":
      return "thinking";
    case "happy":
    case "celebrating":
    case "proud":
    case "love":
    case "cool":
    case "mindblown":
    case "grateful":
    case "surprised":
    case "dancing":
      return "success";
    case "confused":
    case "sad":
      return "error";
    default:
      return "idle";
  }
}

/** Semantic application events that trigger avatar expressions and speech bubbles. */
export type AvatarEvent =
  | "planStart"
  | "planSuccess"
  | "planError"
  | "welcome"
  | "onboardingState"
  | "onboardingPrefs"
  | "favourite"
  | "emptyResults"
  | "retry"
  | "lateNight"
  | "festivalContent"
  | "amazing"
  | "thankYou"
  | "packingStart"
  | "packingSuccess";

export interface AvatarEventContext {
  destination?: string;
  step?: string;
  rateLimited?: boolean;
  customMessage?: string;
}

/** Mapping of application events to Aarohi's reaction expression. */
export const EVENT_EXPRESSION_MAP: Record<AvatarEvent, AvatarExpression> = {
  planStart: "thinking",
  planSuccess: "celebrating",
  planError: "confused",
  welcome: "waving",
  onboardingState: "pointing",
  onboardingPrefs: "encouraging",
  favourite: "love",
  emptyResults: "sad",
  retry: "determined",
  lateNight: "sleepy",
  festivalContent: "dancing",
  amazing: "mindblown",
  thankYou: "grateful",
  packingStart: "thinking",
  packingSuccess: "celebrating",
};

/** Default copy spoken by Aarohi for each semantic event. */
export const EVENT_DEFAULT_MESSAGES: Record<
  AvatarEvent,
  string | ((ctx?: AvatarEventContext) => string)
> = {
  planStart: (ctx) =>
    ctx?.destination
      ? `Crafting your perfect trip to ${ctx.destination}…`
      : "Crafting your perfect trip to India…",
  planSuccess: "Your itinerary is ready! Let's explore.",
  planError: (ctx) =>
    ctx?.rateLimited
      ? "AI request limit reached. Please try again in a few minutes."
      : "Hmm, something went wrong. Let's try again.",
  welcome: "Namaste! I'm Aarohi, your travel guide.",
  onboardingState: "Tap a state on the map to begin your journey.",
  onboardingPrefs: "Tell me about your dream trip — dates, budget, and style.",
  favourite: "Great taste! Saved to your wishlist.",
  emptyResults: "Hmm, no results found. Try a different search?",
  retry: "Let's give it another shot!",
  lateNight: "Burning the midnight oil planning your trip?",
  festivalContent: "Time to celebrate! India's festivals are magical.",
  amazing: "Wow, what a find! This place is incredible.",
  thankYou: "Dhanyavaad! Happy to help. 🙏",
  packingStart: "Potli is packing for your trip…",
  packingSuccess: "Your packing list is ready!",
};

export function getEventMessage(
  event: AvatarEvent,
  ctx?: AvatarEventContext
): string {
  if (ctx?.customMessage) return ctx.customMessage;
  const msg = EVENT_DEFAULT_MESSAGES[event];
  return typeof msg === "function" ? msg(ctx) : msg;
}

/** Multi-agent planner status lines that cycle on AvatarLoadingScreen every 2.5s. */
export const PLANNER_STATUS_LINES: readonly string[] = [
  "Weather, seasons and packing considerations",
  "Transport options and journey timing",
  "Estimated accommodation and budget choices",
  "Day-by-day experiences from the catalog",
  "Travel pace and time between stops",
  "AI review of potential itinerary issues",
] as const;
