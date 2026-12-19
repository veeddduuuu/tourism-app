import type { JournalStorage } from "./journal";

export const THREADS_MEDIA_KEY = "aaroh.threads-media.v1";
export const MAX_PERSONAL_PHOTO_CHARS = 450_000;

export type RetentionPolicy = "session" | "device";

export interface ThreadsPersonalMedia {
  version: 1;
  consentGranted: boolean;
  consentedAt: string | null;
  retention: RetentionPolicy;
  photoDataUrl: string | null;
  photoLabel: string | null;
  updatedAt: string;
}

export interface MediaStorage extends JournalStorage {
  removeItem?(key: string): void;
}

export function defaultPersonalMediaState(now = new Date().toISOString()): ThreadsPersonalMedia {
  return {
    version: 1,
    consentGranted: false,
    consentedAt: null,
    retention: "session",
    photoDataUrl: null,
    photoLabel: null,
    updatedAt: now,
  };
}

export function isValidPersonalPhotoUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_PERSONAL_PHOTO_CHARS &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function isValidPersonalMedia(value: unknown): value is ThreadsPersonalMedia {
  if (!value || typeof value !== "object") return false;
  const record = value as ThreadsPersonalMedia;
  const retentionValid = record.retention === "session" || record.retention === "device";
  const consentValid = typeof record.consentGranted === "boolean";
  const consentedAtValid =
    record.consentedAt === null || isValidIsoTimestamp(record.consentedAt);
  const photoValid =
    record.photoDataUrl === null ||
    (record.consentGranted &&
      record.retention === "device" &&
      isValidPersonalPhotoUrl(record.photoDataUrl));
  const labelValid =
    record.photoLabel === null ||
    (typeof record.photoLabel === "string" && record.photoLabel.length <= 120);

  return (
    record.version === 1 &&
    retentionValid &&
    consentValid &&
    consentedAtValid &&
    photoValid &&
    labelValid &&
    isValidIsoTimestamp(record.updatedAt)
  );
}

export function serializeForPersistence(state: ThreadsPersonalMedia): ThreadsPersonalMedia {
  const persisted: ThreadsPersonalMedia =
    state.retention === "session"
      ? { ...state, photoDataUrl: null, photoLabel: null }
      : state;
  if (!isValidPersonalMedia(persisted)) {
    throw new Error("Personal media state failed validation before saving.");
  }
  return persisted;
}

export function readPersonalMedia(storage: MediaStorage): ThreadsPersonalMedia {
  const raw = storage.getItem(THREADS_MEDIA_KEY);
  if (raw === null) return defaultPersonalMediaState();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPersonalMedia(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new Error(
      "Your saved media preferences could not be read. Existing data is preserved.",
    );
  }
}

function persistPersonalMedia(
  storage: MediaStorage,
  state: ThreadsPersonalMedia,
): ThreadsPersonalMedia {
  const toPersist = serializeForPersistence(state);
  storage.setItem(THREADS_MEDIA_KEY, JSON.stringify(toPersist));
  return state;
}

export function grantPersonalMediaConsent(
  storage: MediaStorage,
  retention: RetentionPolicy = "session",
  currentInMemory?: ThreadsPersonalMedia,
  now = new Date().toISOString(),
): ThreadsPersonalMedia {
  const existing = readPersonalMedia(storage);
  const base = currentInMemory ?? existing;
  const next: ThreadsPersonalMedia = {
    version: 1,
    consentGranted: true,
    consentedAt: base.consentedAt ?? now,
    retention,
    photoDataUrl: base.photoDataUrl,
    photoLabel: base.photoLabel,
    updatedAt: now,
  };
  return persistPersonalMedia(storage, next);
}

export function setPersonalMediaRetention(
  storage: MediaStorage,
  retention: RetentionPolicy,
  currentInMemory?: ThreadsPersonalMedia,
  now = new Date().toISOString(),
): ThreadsPersonalMedia {
  const existing = readPersonalMedia(storage);
  const base = currentInMemory ?? existing;
  const next: ThreadsPersonalMedia = {
    ...base,
    version: 1,
    retention,
    photoDataUrl: base.consentGranted ? base.photoDataUrl : null,
    photoLabel: base.consentGranted ? base.photoLabel : null,
    updatedAt: now,
  };
  return persistPersonalMedia(storage, next);
}

export function savePersonalReferencePhoto(
  storage: MediaStorage,
  photoDataUrl: string,
  photoLabel: string,
  currentInMemory?: ThreadsPersonalMedia,
  now = new Date().toISOString(),
): ThreadsPersonalMedia {
  const existing = readPersonalMedia(storage);
  const base = currentInMemory ?? existing;
  if (!base.consentGranted) {
    throw new Error("Grant consent before adding a personal reference photo.");
  }
  if (!isValidPersonalPhotoUrl(photoDataUrl)) {
    throw new Error("Choose a JPEG, PNG or WebP photo within the local size limit.");
  }
  const cleanLabel = photoLabel.trim().slice(0, 120) || "Local reference photo";
  const next: ThreadsPersonalMedia = {
    ...base,
    version: 1,
    photoDataUrl,
    photoLabel: cleanLabel,
    updatedAt: now,
  };
  return persistPersonalMedia(storage, next);
}

export function removePersonalReferencePhoto(
  storage: MediaStorage,
  currentInMemory?: ThreadsPersonalMedia,
  now = new Date().toISOString(),
): ThreadsPersonalMedia {
  const existing = readPersonalMedia(storage);
  const base = currentInMemory ?? existing;
  const next: ThreadsPersonalMedia = {
    ...base,
    version: 1,
    photoDataUrl: null,
    photoLabel: null,
    updatedAt: now,
  };
  return persistPersonalMedia(storage, next);
}

export function withdrawPersonalMediaConsentAndDelete(
  storage: MediaStorage,
  now = new Date().toISOString(),
): ThreadsPersonalMedia {
  const clean = defaultPersonalMediaState(now);
  if (typeof storage.removeItem === "function") {
    storage.removeItem(THREADS_MEDIA_KEY);
  } else {
    storage.setItem(THREADS_MEDIA_KEY, JSON.stringify(clean));
  }
  return clean;
}
