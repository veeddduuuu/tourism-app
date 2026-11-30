import { Platform } from "react-native";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";

/**
 * Speech output helpers for the Translate tab, on top of expo-speech.
 *
 * Bhashini language codes are bare ISO 639 codes ("hi", "ta", "gom"); the
 * device TTS engines want BCP-47 tags and differ in how they parse them, so
 * the choice of tag/voice lives here instead of in the screen.
 */

/** Device voices tagged differently from Bhashini's code. */
const VOICE_LANGUAGE_ALIASES: Record<string, string[]> = {
  // Goan Konkani — engines that ship it use the macrolanguage tag.
  gom: ["gom", "kok"],
};

/** BCP-47 tag for a Bhashini code, e.g. "hi" → "hi-IN". */
export function speechLocaleFor(code: string): string {
  return `${code}-IN`;
}

function splitTag(tag: string): { lang: string; region: string } {
  const [lang = "", region = ""] = tag.replace(/_/g, "-").split("-");
  return { lang: lang.toLowerCase(), region: region.toUpperCase() };
}

let voiceCache: Speech.Voice[] | null = null;

async function availableVoices(): Promise<Speech.Voice[]> {
  if (voiceCache) return voiceCache;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    // Android and web can answer [] while the engine warms up — don't cache that.
    if (voices.length > 0) voiceCache = voices;
    return voices;
  } catch {
    return [];
  }
}

export interface SpeechTarget {
  language: string;
  voice?: string;
}

/**
 * Picks what to pass to `Speech.speak` for a language, or null when the
 * device lists voices but none for it. An empty list means "unknown", so we
 * still try the plain locale rather than claim speech is unavailable.
 */
export async function resolveSpeechTarget(
  code: string
): Promise<SpeechTarget | null> {
  // Android's engine does `new Locale(language)`, which does not parse region
  // tags, so it gets the bare language code; iOS and web want a full tag.
  const fallback =
    Platform.OS === "android" ? code : speechLocaleFor(code);

  const voices = await availableVoices();
  if (voices.length === 0) return { language: fallback };

  const wanted = VOICE_LANGUAGE_ALIASES[code] ?? [code];
  const matches = voices.filter((v) => wanted.includes(splitTag(v.language).lang));
  if (matches.length === 0) return null;

  const pick =
    matches.find((v) => splitTag(v.language).region === "IN") ?? matches[0];

  if (Platform.OS === "android") {
    // Let the engine choose its default voice for the language — a named
    // voice may be a network-only one that fails offline.
    return { language: splitTag(pick.language).lang };
  }
  return { language: pick.language, voice: pick.identifier };
}

/**
 * iOS speech is silent while the ringer switch is off unless the shared audio
 * session plays in silent mode (expo-speech uses the app's session).
 */
export async function prepareSpeechOutput(): Promise<void> {
  if (Platform.OS !== "ios") return;
  try {
    await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
  } catch {
    // Not fatal — speech still plays with the ringer on.
  }
}
