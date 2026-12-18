import AsyncStorage from "@react-native-async-storage/async-storage";
import { CONSENT_STORAGE_KEY } from "./telemetry";

// Honour an opt-out even if the device refuses the write.
let revoked = false;
export async function deviceConsent() {
  const value = await AsyncStorage.getItem(CONSENT_STORAGE_KEY);
  return !revoked && value === "granted";
}

export async function saveConsent(granted: boolean) {
  if (!granted) revoked = true;
  await AsyncStorage.setItem(CONSENT_STORAGE_KEY, granted ? "granted" : "denied");
  revoked = !granted;
}
