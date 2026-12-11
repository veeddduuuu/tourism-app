import * as Location from 'expo-location';
import type { LocationFix } from './tripCompanion';

export const requestTripPermission = Location.requestForegroundPermissionsAsync;
export const readTripPermission = Location.getForegroundPermissionsAsync;

export async function watchTripPosition(onFix: (fix: LocationFix) => void, onError: (denied: boolean) => void) {
  return Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 12 },
    ({ coords, timestamp }) => onFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp }),
    () => onError(false),
  );
}
