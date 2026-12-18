import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import * as Haptics from "expo-haptics";

import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import MascotAvatar from "./MascotAvatar";
import SpeechBubble from "./SpeechBubble";
import { GUIDE as G } from "../../constants/colors";
import { FONT_FAMILY } from "../../constants/typography";
import { useAppStore, type Guide } from "../../stores/appStore";
import { useWishlist } from "../../stores/wishlistStore";
import { useAvatar } from "../../hooks/useAvatar";
import { AAROHI_GUIDE_PROFILE, buildAvatar } from "../../constants/guides";
import {
  dismissGuideTip,
  getGuideSessionState,
  isSuppressedRoute,
  readGuidePreferences,
  resolveGuideCharacter,
  resolveTipRoute,
  retireGuideFeature,
  selectManualTip,
  selectUnsolicitedTip,
  setGuideMuted,
  setGuideSessionState,
  writeGuidePreferences,
  type GuidePreferences,
  type GuideTipContext,
  type GuideTipItem,
} from "../../lib/guideTips";

export interface GuideCompanionProps {
  tips?: string[];
  /** Set true while modals, forms, or active navigation sheets are open. */
  suppressed?: boolean;
  tripStage?: "no_trip" | "upcoming" | "active" | "completed";
  destination?: string | null;
  savedTripId?: string | null;
  hasSaves?: boolean;
}

const KIND_LABELS: Record<GuideTipItem["kind"], string> = {
  tip: "Travel tip",
  feature_preview: "Feature preview",
  release_update: "What’s new",
};

/**
 * Single right-corner travel guide companion.
 * Rotates contextual tips, feature previews, and release updates with:
 * - at most one unsolicited tip per session and a 24-hour cooldown
 * - dismissal history, retired feature introductions, and mute control
 * - suppression during forms and active navigation
 * - direct routing for cultural questions (Ask Bharat) and trip changes (Planning)
 */
export default function GuideCompanion({
  tips,
  suppressed = false,
  tripStage,
  destination,
  savedTripId,
  hasSaves,
}: GuideCompanionProps) {
  const pathname = usePathname() || "";
  const storeGuide = useAppStore((s) => s.guide);
  const setGuide = useAppStore((s) => s.setGuide);
  const activePlan = useAppStore((s) => s.activePlan);
  const wishlistCount = useWishlist().ids.length;
  const avatar = useAvatar();

  const [prefs, setPrefs] = useState<GuidePreferences>(() => readGuidePreferences());
  const [open, setOpen] = useState(false);
  const [manualOffset, setManualOffset] = useState(0);
  const [activeTip, setActiveTip] = useState<GuideTipItem | null>(null);
  const [isUnsolicited, setIsUnsolicited] = useState(false);
  const promptedRef = useRef(false);

  // Sync persisted guide selection into appStore on mount
  useEffect(() => {
    const loaded = readGuidePreferences();
    setPrefs(loaded);
    const chosen = resolveGuideCharacter(loaded.guideId);
    if (!storeGuide || storeGuide.id !== chosen.id) {
      setGuide({
        ...chosen,
        gender: chosen.defaultGender,
        ageGroup: "adult",
        avatar: buildAvatar(chosen.defaultGender, "adult"),
      });
    }
  }, [setGuide, storeGuide]);

  const guide: Guide = useMemo(() => {
    const chosen = resolveGuideCharacter(prefs.guideId);
    if (storeGuide && storeGuide.id === chosen.id) return storeGuide;
    return {
      ...AAROHI_GUIDE_PROFILE,
      ...chosen,
      gender: chosen.defaultGender,
      ageGroup: "adult",
      avatar: buildAvatar(chosen.defaultGender, "adult"),
    };
  }, [prefs.guideId, storeGuide]);

  const tipContext: GuideTipContext = useMemo(
    () => ({
      pathname,
      formActive: suppressed,
      tripStage: tripStage ?? (activePlan ? "upcoming" : "no_trip"),
      destination: destination ?? activePlan?.destination ?? null,
      savedTripId: savedTripId ?? activePlan?.saved_trip_id ?? null,
      hasSaves: hasSaves ?? wishlistCount > 0,
    }),
    [pathname, suppressed, tripStage, destination, savedTripId, hasSaves, activePlan, wishlistCount],
  );

  const routeSuppressed = isSuppressedRoute(pathname, suppressed);

  // Hide open bubble immediately when entering a form or suppressed surface
  useEffect(() => {
    if (routeSuppressed && open) {
      setOpen(false);
      setIsUnsolicited(false);
    }
  }, [routeSuppressed, open]);

  // Ambient late-night check (>11:00 PM or <5:00 AM) to show sleepy mascot at rest
  useEffect(() => {
    const currentHour = new Date().getHours();
    if (currentHour >= 23 || currentHour < 5) {
      avatar.setExpression("sleepy");
    }
  }, []);

  // Unsolicited tip trigger: strictly <= 1 per session, 24h cooldown, never during forms/navigation or when muted
  useEffect(() => {
    if (routeSuppressed || promptedRef.current) return;
    const latestPrefs = readGuidePreferences();
    const result = selectUnsolicitedTip(latestPrefs, getGuideSessionState(), tipContext, Date.now());
    if (!result.tip) return;
    promptedRef.current = true;
    writeGuidePreferences(result.nextPrefs);
    setGuideSessionState(result.nextSession);
    setPrefs(result.nextPrefs);
    setActiveTip(result.tip);
    setIsUnsolicited(true);
    setOpen(true);
  }, [routeSuppressed, tipContext]);

  // Auto-dismiss unsolicited bubble after 8 seconds of inactivity (manual opens stay until user closes)
  useEffect(() => {
    if (!open || !isUnsolicited) return;
    const timer = setTimeout(() => {
      setOpen(false);
      setIsUnsolicited(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [open, isUnsolicited, activeTip?.id]);

  const fallbackTips = useMemo(() => (tips && tips.length ? tips : guide.tips), [tips, guide.tips]);
  const showBubble = !routeSuppressed && (open || Boolean(avatar.message));
  const accent = guide.color ?? G.action;
  const totem = guide.totem ?? "🪷";

  const displayMessage =
    avatar.message ??
    activeTip?.message ??
    fallbackTips[manualOffset % fallbackTips.length] ??
    guide.greeting;

  const displayTitle = activeTip
    ? `${guide.name} · ${KIND_LABELS[activeTip.kind]}`
    : `${guide.name} · ${guide.role}`;

  const persist = (next: GuidePreferences) => {
    writeGuidePreferences(next);
    setPrefs(next);
  };

  const handleFabPress = () => {
    Haptics.selectionAsync().catch(() => {});
    if (showBubble) {
      setOpen(false);
      setIsUnsolicited(false);
      avatar.dismiss();
      return;
    }
    const latest = readGuidePreferences();
    setPrefs(latest);
    const picked = selectManualTip(latest, tipContext, manualOffset);
    setActiveTip(picked);
    setIsUnsolicited(false);
    setOpen(true);
    if (avatar.expression === "idle") {
      avatar.setExpression("happy");
      setTimeout(() => {
        avatar.setExpression("idle");
      }, 1500);
    }
  };

  const handleNextTip = () => {
    Haptics.selectionAsync().catch(() => {});
    avatar.dismiss();
    const nextOffset = manualOffset + 1;
    setManualOffset(nextOffset);
    setActiveTip(selectManualTip(prefs, tipContext, nextOffset));
    setIsUnsolicited(false);
    setOpen(true);
  };

  const handleDismissTip = () => {
    if (activeTip) {
      persist(dismissGuideTip(prefs, activeTip.id));
    }
    setOpen(false);
    setIsUnsolicited(false);
    setActiveTip(null);
    avatar.dismiss();
  };

  const handleOpenTipAction = () => {
    if (!activeTip) return;
    const target = resolveTipRoute(activeTip, tipContext.savedTripId);
    if (activeTip.featureId) {
      persist(retireGuideFeature(prefs, activeTip.featureId));
    }
    setOpen(false);
    setIsUnsolicited(false);
    if (target) {
      router.push(target as never);
    }
  };

  const handleToggleMute = () => {
    const next = setGuideMuted(prefs, !prefs.muted);
    persist(next);
    if (next.muted) {
      setOpen(false);
      setIsUnsolicited(false);
    }
  };

  const handleCulturalQuestion = () => {
    setOpen(false);
    setIsUnsolicited(false);
    router.push({
      pathname: "/ask-bharat",
      params: tipContext.destination ? { city: tipContext.destination } : undefined,
    } as never);
  };

  const handleTripChange = () => {
    setOpen(false);
    setIsUnsolicited(false);
    if (activePlan) {
      router.push("/trip-chat" as never);
    } else {
      router.push("/plan-with-aarohi" as never);
    }
  };

  const handlePreferences = () => {
    setOpen(false);
    setIsUnsolicited(false);
    router.push("/guide-selector" as never);
  };

  if (routeSuppressed) return null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {showBubble && (
        <SpeechBubble
          title={displayTitle}
          message={activeTip ? `${activeTip.title} — ${displayMessage}` : displayMessage}
          color={G.action}
          position="bottom-right"
          onNext={handleNextTip}
          nextLabel="Next tip →"
          style={styles.bubble}
          textStyle={styles.bubbleText}
          onDismiss={handleDismissTip}
          testID="guide-companion-bubble"
        >
          <View style={styles.actions}>
            {activeTip?.route && activeTip.actionLabel ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={activeTip.actionLabel}
                style={[styles.pill, styles.primaryPill]}
                onPress={handleOpenTipAction}
              >
                <Text style={styles.primaryPillText}>{activeTip.actionLabel}</Text>
              </PressableScale>
            ) : null}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Ask Bharat cultural question"
              style={styles.pill}
              onPress={handleCulturalQuestion}
            >
              <Text style={styles.pillText}>Ask Bharat</Text>
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={activePlan ? "Edit trip in planner" : "Plan a trip"}
              style={styles.pill}
              onPress={handleTripChange}
            >
              <Text style={styles.pillText}>{activePlan ? "Change trip" : "Plan trip"}</Text>
            </PressableScale>
          </View>
          <View style={styles.footerLinks}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Dismiss tip"
              onPress={handleDismissTip}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>Dismiss tip</Text>
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={prefs.muted ? "Unmute proactive tips" : "Mute proactive tips"}
              onPress={handleToggleMute}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>{prefs.muted ? "Unmute tips" : "Mute tips"}</Text>
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Guide preferences"
              onPress={handlePreferences}
              style={styles.linkBtn}
            >
              <Text style={styles.linkText}>Preferences</Text>
            </PressableScale>
          </View>
        </SpeechBubble>
      )}

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={
          showBubble
            ? `Close ${guide.name}’s guide card`
            : `Open ${guide.name}, your travel guide`
        }
        accessibilityState={{ expanded: showBubble }}
        style={[styles.fab, { borderColor: accent }]}
        onPress={handleFabPress}
        testID="guide-companion-fab"
      >
        <MascotAvatar
          expression={avatar.expression}
          size={48}
          showRing={false}
          ringColor={accent}
          testID="guide-companion-avatar"
        />
        <View style={[styles.totem, { backgroundColor: accent }]}>
          <Text style={styles.totemText}>{totem}</Text>
        </View>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    right: 12,
    bottom: 84,
    alignItems: "flex-end",
    zIndex: 999,
    maxWidth: 296,
  },
  bubble: {
    maxWidth: 288,
    marginBottom: 10,
    backgroundColor: G.surface,
    borderColor: G.action,
  },
  bubbleText: {
    color: G.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: 13.5,
    lineHeight: 19,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  pill: {
    backgroundColor: G.subtle,
    borderColor: G.edge,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: "center",
  },
  primaryPill: {
    backgroundColor: G.action,
    borderColor: G.action,
  },
  pillText: {
    color: G.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12.5,
  },
  primaryPillText: {
    color: G.inverse,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12.5,
  },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: G.line,
  },
  linkBtn: {
    paddingVertical: 4,
  },
  linkText: {
    color: G.secondary,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: 12,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: G.surface,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  totem: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: G.surface,
  },
  totemText: {
    fontSize: 11,
  },
});
