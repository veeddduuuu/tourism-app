import type { Listing, ListingsResponse } from "../../services/contracts";

/** Visible text plus the fuller wording a screen reader should say. */
export interface Label {
  text: string;
  spoken: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "google_places" → "Google Places". The API sends a provider id, not a display name. */
export function providerLabel(id: string): string {
  const name = id
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return name || "the provider";
}

/**
 * Seconds since the provider data was fetched, as of `now`. `ageS` is computed
 * on the server (no client clock skew); time since the response arrived is added.
 */
export function currentAgeS(res: ListingsResponse, receivedAt: number, now: number): number {
  const serverAge = Number.isFinite(res.ageS)
    ? res.ageS
    : (receivedAt - Date.parse(res.fetchedAt)) / 1000;
  return Math.max(0, (Number.isFinite(serverAge) ? serverAge : 0) + (now - receivedAt) / 1000);
}

/** "Updated 12 min ago". */
export function freshnessLabel(ageS: number): Label {
  if (ageS < 60) return { text: "Updated just now", spoken: "Updated just now" };
  const min = Math.floor(ageS / 60);
  if (min < 60) return { text: `Updated ${min} min ago`, spoken: `Updated ${plural(min, "minute")} ago` };
  const h = Math.floor(min / 60);
  if (h < 24) return { text: `Updated ${h} hr ago`, spoken: `Updated ${plural(h, "hour")} ago` };
  const d = Math.floor(h / 24);
  return { text: `Updated ${plural(d, "day")} ago`, spoken: `Updated ${plural(d, "day")} ago` };
}

export function ratingLabel(rating: number, count: number | null): Label {
  const r = rating.toFixed(1);
  const c = count != null && count > 0 ? count.toLocaleString() : null;
  return {
    text: c ? `${r} (${c})` : r,
    spoken: `Rated ${r} out of 5${c ? ` from ${c} review${count === 1 ? "" : "s"}` : ""}`,
  };
}

/** Provider price text wins; otherwise the 1–4 price level as rupee signs. */
export function priceLabel(listing: Listing): Label | null {
  if (listing.priceText) return { text: listing.priceText, spoken: listing.priceText };
  if (listing.priceLevel == null) return null;
  const level = Math.min(4, Math.max(1, Math.round(listing.priceLevel)));
  return { text: "₹".repeat(level), spoken: `Price level ${level} of 4` };
}

export function distanceLabel(km: number | null): Label | null {
  if (km == null || !Number.isFinite(km) || km < 0) return null;
  if (km < 1) {
    const m = Math.max(10, Math.round(km * 100) * 10);
    return { text: `${m} m away`, spoken: `${m} metres away` };
  }
  const v = km < 10 ? km.toFixed(1) : String(Math.round(km));
  return { text: `${v} km away`, spoken: `${v} kilometres away` };
}

/** Only hand off http(s) links to the browser. */
export function isWebUrl(url: string | null): url is string {
  return url != null && /^https?:\/\//i.test(url);
}
