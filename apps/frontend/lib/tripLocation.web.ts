import type { LocationFix } from './tripCompanion';

const options: PositionOptions = { enableHighAccuracy: true, maximumAge: 8000, timeout: 15_000 };

export async function readTripPermission() {
  if (!navigator.geolocation) throw new Error('This browser does not expose location.');
  const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  return { granted: permission?.state !== 'denied', canAskAgain: permission?.state !== 'denied' };
}

export async function requestTripPermission() {
  if (!navigator.geolocation) throw new Error('This browser does not expose location.');
  const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (permission?.state === 'granted') return { granted: true, canAskAgain: true };
  if (permission?.state === 'denied') return { granted: false, canAskAgain: false };
  return new Promise<{ granted: boolean; canAskAgain: boolean }>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      () => resolve({ granted: true, canAskAgain: true }),
      (error) => {
        if (error.code === 1) resolve({ granted: false, canAskAgain: false });
        else reject(error);
      },
      options,
    );
  });
}

export async function watchTripPosition(onFix: (fix: LocationFix) => void, onError: (denied: boolean) => void) {
  const position = navigator.geolocation.watchPosition(
    ({ coords, timestamp }) => onFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, timestamp }),
    (error) => onError(error.code === 1),
    options,
  );
  return { remove: () => navigator.geolocation.clearWatch(position) };
}
