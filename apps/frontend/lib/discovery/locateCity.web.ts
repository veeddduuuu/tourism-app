// A single browser request covers both the permission prompt and the position.
export function locateForDiscovery(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Geolocation unavailable"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      error => {
        if (error.code === 1) resolve(null);
        else reject(error);
      },
      { timeout: 12_000, maximumAge: 0 },
    );
  });
}
