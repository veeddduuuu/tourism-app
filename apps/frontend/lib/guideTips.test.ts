import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultGuidePreferences,
  dismissGuideTip,
  eligibleTips,
  GUIDE_TIP_CATALOG,
  isSuppressedRoute,
  readGuidePreferences,
  resetGuideTipHistory,
  resolveTipRoute,
  retireGuideFeature,
  selectManualTip,
  selectUnsolicitedTip,
  setGuideMuted,
  setSelectedGuide,
  TIP_COOLDOWN_MS,
  writeGuidePreferences,
} from "./guideTips";

test("unsolicited tips enforce 1 per session, 24-hour cooldown, mute, dismissal and feature retirement", () => {
  const t0 = Date.UTC(2026, 11, 19, 10, 0, 0);
  let prefs = defaultGuidePreferences();
  let session = { unsolicitedShown: 0 };
  const ctx = { pathname: "/itinerary", tripStage: "upcoming" as const, savedTripId: "trip-1" };

  // First unsolicited tip succeeds
  const first = selectUnsolicitedTip(prefs, session, ctx, t0);
  assert.ok(first.tip);
  prefs = first.nextPrefs;
  session = first.nextSession;
  assert.equal(session.unsolicitedShown, 1);

  // Second unsolicited tip in the same session is blocked even after 24h
  const sameSession = selectUnsolicitedTip(prefs, session, ctx, t0 + TIP_COOLDOWN_MS + 1000);
  assert.equal(sameSession.tip, null);

  // New session within 24h cooldown is blocked
  const withinCooldown = selectUnsolicitedTip(prefs, { unsolicitedShown: 0 }, ctx, t0 + TIP_COOLDOWN_MS - 1000);
  assert.equal(withinCooldown.tip, null);

  // New session after 24h succeeds and rotates
  const afterCooldown = selectUnsolicitedTip(prefs, { unsolicitedShown: 0 }, ctx, t0 + TIP_COOLDOWN_MS + 1000);
  assert.ok(afterCooldown.tip);

  // Mute blocks unsolicited tips completely
  const mutedPrefs = setGuideMuted(defaultGuidePreferences(), true);
  assert.equal(selectUnsolicitedTip(mutedPrefs, { unsolicitedShown: 0 }, ctx, t0).tip, null);

  // Dismissed tip and retired feature introduction never return until reset
  const taj = GUIDE_TIP_CATALOG.find((t) => t.id === "preview-taj-comparison")!;
  const wardrobe = GUIDE_TIP_CATALOG.find((t) => t.id === "preview-banarasi-clothing")!;
  let filtered = dismissGuideTip(defaultGuidePreferences(), taj.id);
  filtered = retireGuideFeature(filtered, wardrobe.featureId!);
  const remaining = eligibleTips(filtered, ctx);
  assert.equal(remaining.some((t) => t.id === taj.id), false);
  assert.equal(remaining.some((t) => t.id === wardrobe.id), false);

  // Reset restores tips and unmutes
  const reset = resetGuideTipHistory(setGuideMuted(filtered, true));
  assert.equal(reset.muted, false);
  assert.equal(reset.dismissedIds.length, 0);
  assert.equal(reset.usedFeatureIds.length, 0);
  assert.ok(selectManualTip(reset, ctx, 0));
});

test("guide suppresses proactive tips during forms and navigation and persists preferences", () => {
  assert.equal(isSuppressedRoute("/trip-preferences"), true);
  assert.equal(isSuppressedRoute("/plan-with-aarohi"), true);
  assert.equal(isSuppressedRoute("/trip-chat"), true);
  assert.equal(isSuppressedRoute("/login"), true);
  assert.equal(isSuppressedRoute("/itinerary", true), true);
  assert.equal(isSuppressedRoute("/itinerary", false), false);

  const blocked = selectUnsolicitedTip(
    defaultGuidePreferences(),
    { unsolicitedShown: 0 },
    { pathname: "/trip-preferences", tripStage: "no_trip" },
    Date.UTC(2026, 11, 19, 10, 0, 0),
  );
  assert.equal(blocked.tip, null);

  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
  let prefs = setSelectedGuide(defaultGuidePreferences(), "meera");
  prefs = setGuideMuted(prefs, true);
  prefs = dismissGuideTip(prefs, "preview-pune-outings");
  writeGuidePreferences(prefs, storage);

  const reloaded = readGuidePreferences(storage);
  assert.equal(reloaded.guideId, "meera");
  assert.equal(reloaded.muted, true);
  assert.deepEqual(reloaded.dismissedIds, ["preview-pune-outings"]);

  // Packing tip resolves dynamically to saved trip or itinerary
  const potli = GUIDE_TIP_CATALOG.find((t) => t.id === "preview-potli-packing")!;
  assert.equal(resolveTipRoute(potli, "saved-42"), "/packing-list/saved-42");
  assert.equal(resolveTipRoute(potli, null), "/itinerary");

  const outings = GUIDE_TIP_CATALOG.find((t) => t.id === "preview-pune-outings")!;
  assert.equal(outings.route, "/outings?city=Pune");
  const trails = GUIDE_TIP_CATALOG.find((t) => t.id === "preview-aaroh-trails")!;
  assert.equal(trails.route, "/trails");
});
