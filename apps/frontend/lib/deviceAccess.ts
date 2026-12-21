import { Platform } from "react-native";
import { getPref, setPref } from "./prefs";
import { readTripPermission, requestTripPermission } from "./tripLocation";

export const DEVICE_ACCESS = {
  location: "access_location",
  voiceUpload: "access_voice_upload",
  photoUpload: "access_photo_upload",
} as const;

export async function requestLocationAccess() {
  if (await getPref(DEVICE_ACCESS.location) === "off") return { granted: false, canAskAgain: false };
  if (Platform.OS === "web") return requestTripPermission();
  const permission = await readTripPermission();
  if (permission.granted || !permission.canAskAgain) return permission;
  return requestTripPermission();
}

export async function photoUploadAllowed() {
  return await getPref(DEVICE_ACCESS.photoUpload) === "on";
}

export async function storeDeviceAccess(location: boolean, photoUpload: boolean, voiceUpload: boolean) {
  await Promise.all([
    setPref(DEVICE_ACCESS.location, location ? "on" : "off"),
    setPref(DEVICE_ACCESS.voiceUpload, voiceUpload ? "on" : "off"),
    setPref(DEVICE_ACCESS.photoUpload, photoUpload ? "on" : "off"),
  ]);
}
