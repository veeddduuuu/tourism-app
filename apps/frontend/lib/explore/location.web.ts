import { coordinates } from "./feed";

export async function readNearbyLocation() {
  return new Promise<{ kind: "denied"; canAskAgain: false } | { kind: "fix"; point: { lat: number; lng: number } }>((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("Location is unavailable")); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const point = coordinates(coords.latitude, coords.longitude);
      if (point) resolve({ kind: "fix", point });
      else reject(new Error("Location fix unavailable"));
    }, error => {
      if (error.code === error.PERMISSION_DENIED) resolve({ kind: "denied", canAskAgain: false });
      else reject(error);
    }, { timeout: 12_000, maximumAge: 60_000 });
  });
}
