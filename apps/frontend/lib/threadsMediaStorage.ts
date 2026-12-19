import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import {
  defaultPersonalMediaState,
  readPersonalMedia,
  serializeForPersistence,
  THREADS_MEDIA_KEY,
  type ThreadsPersonalMedia,
} from "./threadsMedia";

export async function loadDevicePersonalMedia(): Promise<ThreadsPersonalMedia> {
  if (Platform.OS === "web") {
    if (typeof localStorage === "undefined") return defaultPersonalMediaState();
    return readPersonalMedia(localStorage);
  }
  const raw = await AsyncStorage.getItem(THREADS_MEDIA_KEY);
  return readPersonalMedia({
    getItem: () => raw,
    setItem: () => {},
  });
}

export async function syncDevicePersonalMedia(
  next: ThreadsPersonalMedia,
  deleteAll = false,
): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage === "undefined") return;
    if (deleteAll) localStorage.removeItem(THREADS_MEDIA_KEY);
    else localStorage.setItem(THREADS_MEDIA_KEY, JSON.stringify(serializeForPersistence(next)));
    return;
  }
  if (deleteAll) {
    await AsyncStorage.removeItem(THREADS_MEDIA_KEY);
    return;
  }
  await AsyncStorage.setItem(THREADS_MEDIA_KEY, JSON.stringify(serializeForPersistence(next)));
}
