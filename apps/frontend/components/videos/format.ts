import type { PlaceVideo } from "../../services/contracts";

/** 75 → "1:15", 3725 → "1:02:05"; null when the duration is unknown. */
export function formatDuration(totalS: number | null): string | null {
  if (totalS == null || !Number.isFinite(totalS) || totalS <= 0) return null;
  const s = Math.round(totalS);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Screen-reader version of the duration: "3 minutes 20 seconds". */
export function spokenDuration(totalS: number | null): string | null {
  if (totalS == null || !Number.isFinite(totalS) || totalS <= 0) return null;
  const s = Math.round(totalS);
  const parts: string[] = [];
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) parts.push(`${h} hour${h === 1 ? "" : "s"}`);
  if (m) parts.push(`${m} minute${m === 1 ? "" : "s"}`);
  if (sec) parts.push(`${sec} second${sec === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/** "Hawa Mahal · Rajasthan" — whichever of the two the video is linked to. */
export function placeLine(video: PlaceVideo): string {
  return [video.placeName, video.stateName].filter(Boolean).join(" · ");
}
