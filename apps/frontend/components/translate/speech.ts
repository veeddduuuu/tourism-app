import { Platform } from "react-native";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";

/**
 * Native device speech synthesis helpers for Translate, built on expo-speech.
 * Maps ISO 639 codes to BCP-47 tags and matches installed device voices
 * dynamically without silently falling back to an unrelated language.
 */

const VOICE_LANGUAGE_ALIASES: Record<string, string[]> = {
  gom: ["gom", "kok"],
  mni: ["mni"],
  sat: ["sat"],
  brx: ["brx"],
  doi: ["doi"],
  mai: ["mai"],
};

const RTL_CODES = new Set(["ur", "ks", "sd"]);

export function isRtlCode(code: string): boolean {
  return RTL_CODES.has(code.trim().toLowerCase());
}

/** BCP-47 tag for a language code, e.g. "hi" → "hi-IN". */
export function speechLocaleFor(code: string): string {
  const clean = code.trim().toLowerCase();
  if (!clean || clean === "auto") return "en-IN";
  return `${clean}-IN`;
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
 * device lists voices but none match the requested language.
 */
export async function resolveSpeechTarget(
  code: string
): Promise<SpeechTarget | null> {
  const clean = code.trim().toLowerCase();
  if (!clean || clean === "auto") return null;

  // Android's engine expects bare language tags for offline voices; iOS/web use BCP-47.
  const fallback = Platform.OS === "android" ? clean : speechLocaleFor(clean);

  const voices = await availableVoices();
  if (voices.length === 0) return { language: fallback };

  const wanted = VOICE_LANGUAGE_ALIASES[clean] ?? [clean];
  const matches = voices.filter((v) => wanted.includes(splitTag(v.language).lang));
  if (matches.length === 0) return null;

  const pick =
    matches.find((v) => splitTag(v.language).region === "IN") ?? matches[0];

  if (Platform.OS === "android") {
    return { language: splitTag(pick.language).lang };
  }
  return { language: pick.language, voice: pick.identifier };
}

/**
 * iOS speech is silent while the ringer switch is off unless the shared audio
 * session plays in silent mode.
 */
export async function prepareSpeechOutput(): Promise<void> {
  if (Platform.OS !== "ios") return;
  try {
    await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
  } catch {
    // Not fatal — speech still plays with the ringer on.
  }
}
