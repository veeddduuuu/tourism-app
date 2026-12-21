import { requestLocationAccess } from "../deviceAccess";
import { Accuracy, getCurrentPositionAsync } from "expo-location";

export async function locateForDiscovery() {
  const permission = await requestLocationAccess();
  if (!permission.granted) return null;
  const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
  return { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
}
