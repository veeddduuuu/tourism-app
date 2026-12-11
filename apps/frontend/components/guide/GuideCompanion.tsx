import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";

import PressableScale from "../common/PressableScale";
import MascotAvatar from "./MascotAvatar";
import SpeechBubble from "./SpeechBubble";
import { useAppStore, Guide } from "../../stores/appStore";
import { useAvatar } from "../../hooks/useAvatar";
import { AAROHI_GUIDE_PROFILE } from "../../constants/guides";

/**
 * Floating guide companion shown on top of the tab navigation.
 * Uses Aarohi's animated MascotAvatar (looping idle.gif by default) and reacts
 * seamlessly to speech events and user tap interactions.
 */
export default function GuideCompanion({ tips }: { tips?: string[] }) {
  const storeGuide = useAppStore((s: any) => s.guide) as Guide | null;
  const guide = storeGuide ?? AAROHI_GUIDE_PROFILE;
  const avatar = useAvatar();

  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(-1); // -1 => greeting, then cycles tips

  const list = useMemo(() => {
    return tips && tips.length ? tips : guide.tips;
  }, [tips, guide.tips]);

  const showBubble = open || Boolean(avatar.message);
  const message = avatar.message ?? (idx < 0 ? guide.greeting : list[idx % list.length]);
  const accent = guide.color ?? "#E8581A";
  const totem = guide.totem ?? "🪷";

  // Auto-dismiss the bubble after 4 seconds of inactivity when opened
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setOpen(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [open, idx]);

  // Ambient late-night check (>11:00 PM or <5:00 AM) to show sleepy mascot at rest
  useEffect(() => {
    const currentHour = new Date().getHours();
    if (currentHour >= 23 || currentHour < 5) {
      avatar.setExpression("sleepy");
    }
  }, []);

  const handleFabPress = () => {
    Haptics.selectionAsync().catch(() => {});
    if (showBubble) {
      setOpen(false);
      avatar.dismiss();
    } else {
      setIdx((i) => (i + 1) % list.length);
      setOpen(true);
      // Brief happy reaction when tapped if currently resting in idle
      if (avatar.expression === "idle") {
        avatar.setExpression("happy");
        setTimeout(() => {
          avatar.setExpression("idle");
        }, 1500);
      }
    }
  };

  const handleNextTip = () => {
    Haptics.selectionAsync().catch(() => {});
    avatar.dismiss();
    setIdx((i) => (i + 1) % list.length);
    setOpen(true);
  };

  const handleDismissBubble = () => {
    setOpen(false);
    avatar.dismiss();
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {showBubble && (
        <SpeechBubble
          title={`${guide.name} · ${guide.role}`}
          message={message}
          color={accent}
          position="bottom-right"
          onNext={handleNextTip}
          nextLabel="Next tip →"
          style={styles.bubble}
          onDismiss={handleDismissBubble}
          testID="guide-companion-bubble"
        />
      )}

      <PressableScale
        accessibilityLabel={showBubble ? "Dismiss Aarohi’s tip" : "Ask Aarohi for a tip"}
        accessibilityState={{ expanded: showBubble }}
        style={[styles.fab, { borderColor: accent }]}
        onPress={handleFabPress}
        testID="guide-companion-fab"
      >
        <MascotAvatar
          expression={avatar.expression}
          size={52}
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
    right: 16,
    bottom: 84,
    alignItems: "flex-end",
    zIndex: 999,
  },
  bubble: {
    maxWidth: 260,
    marginBottom: 10,
  },
  fab: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#18234B",
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 12,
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
    borderColor: "#0A0A0A",
  },
  totemText: {
    fontSize: 11,
  },
});
