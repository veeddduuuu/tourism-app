import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

/**
 * Tiny persisted key/value store for device preferences (e.g. onboarding
 * done). SecureStore on native, localStorage on web. Failures read as
 * "unset" so a storage problem can never block the app.
 */
const PREFIX = "aaroh.";

export async function getPref(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return globalThis.localStorage?.getItem(PREFIX + key) ?? null;
    }
    return await SecureStore.getItemAsync(PREFIX + key);
  } catch {
    return null;
  }
}

export async function setPref(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (value === null) globalThis.localStorage?.removeItem(PREFIX + key);
      else globalThis.localStorage?.setItem(PREFIX + key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(PREFIX + key);
    else await SecureStore.setItemAsync(PREFIX + key, value);
  } catch {
    // Non-critical: the preference just won't survive a restart.
  }
}

export const PREF_KEYS = {
  onboardingDone: "onboarding_done",
  introSlide: "intro_slide",
} as const;
