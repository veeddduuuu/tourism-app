import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from "expo-location";

export async function locateForDiscovery() {
  const permission = await requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
  return { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
}
