import { GARMENT_REFERENCES } from "@aaroh/shared";
import assert from "node:assert/strict";
import test from "node:test";
import { SHOWCASE } from "../constants/showcase";
import {
  detectDeviceCapabilities,
  evaluateTryOnCapabilities,
  filterGarments,
  GARMENT_STORIES,
  regionalGarment,
  resolveFeatureDispatch,
  resolveInitialGarmentIndex,
  resolveVisualMode,
} from "./threads";
import {
  grantPersonalMediaConsent,
  readPersonalMedia,
  removePersonalReferencePhoto,
  savePersonalReferencePhoto,
  setPersonalMediaRetention,
  THREADS_MEDIA_KEY,
  withdrawPersonalMediaConsentAndDelete,
  type MediaStorage,
} from "./threadsMedia";

function createMemoryStorage(): MediaStorage & { dump: () => string | null } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => map.get(THREADS_MEDIA_KEY) ?? null,
  };
}

const VALID_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/";

test("all garments carry complete story, state, occasion, craft, drape and unverified 3D flag", () => {
  assert.equal(GARMENT_STORIES.length, 15);
  const ids = new Set<string>();
  for (const item of GARMENT_STORIES) {
    assert.ok(!ids.has(item.id), `Duplicate id ${item.id}`);
    ids.add(item.id);
    assert.ok(item.storyTitle.length > 5);
    assert.ok(item.storySummary.length > 20);
    assert.ok(item.storyChapters.length === 3);
    assert.ok(item.state.length > 0);
    assert.ok(item.occasion.length > 0);
    assert.ok(item.craft.length > 0);
    assert.ok(item.drapeNotes.length > 10);
    assert.ok(item.sourceNote.length > 10);
    assert.equal(item.licensedModelVerified, false);
  }
  assert.equal(GARMENT_STORIES[0].name, "Banarasi Saree");
  assert.equal(GARMENT_STORIES[0].state, "Uttar Pradesh");
});

test("Banarasi story and collection filters resolve canonical indices", () => {
  assert.equal(resolveInitialGarmentIndex(undefined), 0);
  assert.equal(resolveInitialGarmentIndex("banarasi-saree"), 0);
  assert.equal(resolveInitialGarmentIndex("Banarasi"), 0);
  assert.equal(resolveInitialGarmentIndex("7"), 6);
  assert.equal(GARMENT_STORIES[resolveInitialGarmentIndex("7")].name, "Dhoti");

  const upFestive = filterGarments("Uttar Pradesh", "Festive & Wedding");
  assert.equal(upFestive.length, 1);
  assert.equal(upFestive[0].index, 0);
  assert.equal(upFestive[0].garment.name, "Banarasi Saree");

  const rajasthanAll = filterGarments("Rajasthan & Gujarat", "All");
  assert.deepEqual(
    rajasthanAll.map((entry) => entry.garment.name),
    ["Bandhani", "Lehenga Choli", "Angarkha"],
  );
  assert.deepEqual(
    rajasthanAll.map((entry) => entry.index),
    [2, 7, 8],
  );
});

test("feature dispatcher routes legacy clothing links, showcase targets and unknown IDs safely", () => {
  assert.deepEqual(resolveFeatureDispatch("wardrobe", true, SHOWCASE), {
    kind: "wardrobe",
    alias: "wardrobe",
  });
  assert.deepEqual(resolveFeatureDispatch("try-on", false, SHOWCASE), {
    kind: "wardrobe",
    alias: "try-on",
  });
  assert.deepEqual(resolveFeatureDispatch("threads", true, SHOWCASE), {
    kind: "wardrobe",
    alias: "threads",
  });
  assert.deepEqual(resolveFeatureDispatch("threads-of-india", false, SHOWCASE), {
    kind: "wardrobe",
    alias: "threads-of-india",
  });
  assert.deepEqual(resolveFeatureDispatch("suvidha", true, SHOWCASE), { kind: "suvidha" });
  assert.deepEqual(resolveFeatureDispatch("safarnama", true, SHOWCASE), { kind: "safarnama" });
  assert.deepEqual(resolveFeatureDispatch("cinema", false, SHOWCASE), {
    kind: "redirect",
    href: "/cinema",
  });
  assert.deepEqual(resolveFeatureDispatch("offline", true, SHOWCASE), {
    kind: "redirect",
    href: "/offline",
  });
  assert.deepEqual(resolveFeatureDispatch("offline", false, SHOWCASE), {
    kind: "not-found",
    id: "offline",
  });
  for (const unknown of ["launch", "platform", "membership", "unknown-id", "monument-ar"]) {
    assert.deepEqual(resolveFeatureDispatch(unknown, true, SHOWCASE), {
      kind: "not-found",
      id: unknown,
    });
  }

  assert.equal(resolveVisualMode(undefined, "try-on"), "concept");
  assert.equal(resolveVisualMode("3d", "wardrobe"), "3d");
  assert.equal(resolveVisualMode(undefined, "wardrobe"), "illustration");
});

test("capability evaluator distinguishes active illustration, concept AI, unsupported 3D and unverified fitting", () => {
  const banarasi = GARMENT_STORIES[0];
  const unsupportedDevice = detectDeviceCapabilities(true);
  assert.equal(unsupportedDevice.webglSupported, false);
  assert.equal(unsupportedDevice.photoPickerSupported, false);

  const onUnsupported = evaluateTryOnCapabilities({
    garment: banarasi,
    capabilities: unsupportedDevice,
    consentGranted: false,
    city: "Varanasi",
  });
  const byId = Object.fromEntries(onUnsupported.map((item) => [item.id, item]));
  assert.equal(byId.illustration.enabled, true);
  assert.equal(byId.illustration.status, "active");
  assert.equal(byId.concept.enabled, true);
  assert.equal(byId["3d"].enabled, false);
  assert.equal(byId["3d"].status, "unsupported_device");
  assert.equal(byId.personal.enabled, false);
  assert.equal(byId.personal.status, "unsupported_device");

  const supportedWeb = {
    webglSupported: true,
    webglLabel: "WebGL 3D context available",
    photoPickerSupported: true,
    reducedMotion: false,
  };
  const withWebGL = Object.fromEntries(
    evaluateTryOnCapabilities({
      garment: banarasi,
      capabilities: supportedWeb,
      consentGranted: true,
      personalFittingVerified: false,
    }).map((item) => [item.id, item]),
  );
  assert.equal(withWebGL["3d"].enabled, false);
  assert.equal(withWebGL["3d"].status, "unverified_assets");
  assert.equal(withWebGL.personal.enabled, false);
  assert.equal(withWebGL.personal.status, "unverified_provider");
});

test("personal media consent, session vs device retention, removal and withdrawal keep storage safe", () => {
  const storage = createMemoryStorage();
  const initial = readPersonalMedia(storage);
  assert.equal(initial.consentGranted, false);
  assert.equal(initial.retention, "session");
  assert.equal(initial.photoDataUrl, null);

  assert.throws(
    () => savePersonalReferencePhoto(storage, VALID_JPEG, "Portrait.jpg", initial),
    /Grant consent/,
  );

  let state = grantPersonalMediaConsent(storage, "session", initial);
  state = savePersonalReferencePhoto(storage, VALID_JPEG, "Portrait.jpg", state);
  assert.equal(state.photoDataUrl, VALID_JPEG);
  // Session retention keeps the photo only in memory and writes null to durable storage.
  const persistedSession = JSON.parse(storage.dump() ?? "{}");
  assert.equal(persistedSession.retention, "session");
  assert.equal(persistedSession.photoDataUrl, null);

  // Opting into device retention persists the validated photo locally.
  state = setPersonalMediaRetention(storage, "device", state);
  const persistedDevice = JSON.parse(storage.dump() ?? "{}");
  assert.equal(persistedDevice.retention, "device");
  assert.equal(persistedDevice.photoDataUrl, VALID_JPEG);

  // Switching back to session wipes the persisted photo from storage while keeping current session state.
  state = setPersonalMediaRetention(storage, "session", state);
  assert.equal(JSON.parse(storage.dump() ?? "{}").photoDataUrl, null);

  // Removing photo clears both memory and storage.
  state = removePersonalReferencePhoto(storage, state);
  assert.equal(state.photoDataUrl, null);
  assert.equal(JSON.parse(storage.dump() ?? "{}").photoDataUrl, null);

  // Full withdrawal deletes the key completely.
  state = withdrawPersonalMediaConsentAndDelete(storage);
  assert.equal(state.consentGranted, false);
  assert.equal(storage.dump(), null);
});

test("personal media rejects corrupt data without overwriting and rejects invalid image URLs", () => {
  const corruptRaw = "{not-json";
  const storage: MediaStorage = {
    getItem: () => corruptRaw,
    setItem: () => {
      throw new Error("Must not overwrite corrupt storage");
    },
  };
  assert.throws(() => readPersonalMedia(storage), /preserved/);
  assert.throws(() => grantPersonalMediaConsent(storage, "device"), /preserved/);

  const mem = createMemoryStorage();
  const consented = grantPersonalMediaConsent(mem, "device");
  assert.throws(
    () => savePersonalReferencePhoto(mem, "https://example.com/photo.jpg", "Remote", consented),
    /JPEG, PNG or WebP/,
  );
});

test("regional clothing resolves Pune and Maharashtra without overriding a known region", () => {
  assert.equal(regionalGarment("Maharashtra", "Pune")?.id, "paithani-saree");
  assert.equal(regionalGarment(undefined, " Pune ")?.id, "paithani-saree");
  assert.equal(regionalGarment("Tamil Nadu", "Pune")?.id, "kanjeevaram-saree");
  assert.equal(regionalGarment("Gujarat")?.id, "bandhani");
  assert.equal(regionalGarment("Kerala")?.id, "kasavu-saree");
  assert.equal(regionalGarment("Uttar Pradesh", "Lucknow")?.id, "chikankari-kurta");
});

test("every garment has one attributed photo reference and editing instruction", () => {
  assert.deepEqual(Object.keys(GARMENT_REFERENCES).sort(), GARMENT_STORIES.map(item => item.id).sort());
  for (const reference of Object.values(GARMENT_REFERENCES)) {
    assert.equal(new URL(reference.referenceUrl).protocol, "https:");
    assert.equal(new URL(reference.sourceUrl).protocol, "https:");
    assert.ok(reference.credit && reference.guidance);
  }
});
