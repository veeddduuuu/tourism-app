import { requestLocationAccess } from "../deviceAccess";
import * as Location from "expo-location";
import { coordinates } from "./feed";

export async function readNearbyLocation() {
  const permission = await requestLocationAccess();
  if (!permission.granted) return { kind: "denied" as const, canAskAgain: permission.canAskAgain };
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("Location timed out")), 12_000);
      }),
    ]);
    const point = coordinates(fix.coords.latitude, fix.coords.longitude);
    if (!point) throw new Error("Location fix unavailable");
    return { kind: "fix" as const, point };
  } finally {
    clearTimeout(timeout);
  }
}
