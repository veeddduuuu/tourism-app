import type { ImageSource } from "expo-image";
import type { AvatarExpression } from "./avatarExpressions";

/**
 * Mascot expression art registry for Aarohi.
 *
 * Metro bundler requires static require() calls for local assets.
 * As assets are added to `apps/frontend/assets/mascot/`, register them
 * in MASCOT_EXPRESSIONS below.
 *
 * Any unregistered expression gracefully degrades down the fallback chain:
 * Target Expression → Idle Expression → MASCOT_FALLBACK (aarohi.jpg)
 */
export const MASCOT_EXPRESSIONS: Partial<Record<AvatarExpression, ImageSource>> = {
  // === GIF loops (register as files are placed in assets/mascot/) ===
  // idle: require("../assets/mascot/idle.gif"),
  // thinking: require("../assets/mascot/thinking.gif"),
  // waving: require("../assets/mascot/waving.gif"),
  // talking: require("../assets/mascot/talking.gif"),
  // celebrating: require("../assets/mascot/celebrating.gif"),
  // searching: require("../assets/mascot/searching.gif"),
  // dancing: require("../assets/mascot/dancing.gif"),
  // typing: require("../assets/mascot/typing.gif"),

  // === PNG snapshots (register as files are placed in assets/mascot/) ===
  // happy: require("../assets/mascot/happy.png"),
  // confused: require("../assets/mascot/confused.png"),
  // pointing: require("../assets/mascot/pointing.png"),
  // proud: require("../assets/mascot/proud.png"),
  // sleepy: require("../assets/mascot/sleepy.png"),
  // surprised: require("../assets/mascot/surprised.png"),
  // curious: require("../assets/mascot/curious.png"),
  // encouraging: require("../assets/mascot/encouraging.png"),
  // sad: require("../assets/mascot/sad.png"),
  // love: require("../assets/mascot/love.png"),
  // cool: require("../assets/mascot/cool.png"),
  // mindblown: require("../assets/mascot/mindblown.png"),
  // grateful: require("../assets/mascot/grateful.png"),
  // nervous: require("../assets/mascot/nervous.png"),
  // determined: require("../assets/mascot/determined.png"),
};

/** Static Aarohi fallback asset guaranteed to exist in assets/mascot/aarohi.jpg */
export const MASCOT_FALLBACK: ImageSource = require("../assets/mascot/aarohi.jpg");

/**
 * Returns the best available image source for the requested expression:
 * 1. Target expression (if registered)
 * 2. Idle expression (if registered)
 * 3. Static MASCOT_FALLBACK (aarohi.jpg)
 */
export function getMascotExpression(expression?: AvatarExpression): ImageSource {
  if (!expression) {
    return MASCOT_EXPRESSIONS["idle"] ?? MASCOT_FALLBACK;
  }
  return (
    MASCOT_EXPRESSIONS[expression] ??
    MASCOT_EXPRESSIONS["idle"] ??
    MASCOT_FALLBACK
  );
}

/** Check if custom artwork has been registered for the specified expression. */
export function hasMascotExpression(expression: AvatarExpression): boolean {
  return Boolean(MASCOT_EXPRESSIONS[expression]);
}
