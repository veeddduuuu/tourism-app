import { EDITORIAL } from "../../constants/colors";
import React, { memo, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pressable } from "../common/EditorialControls";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeOut, useReducedMotion } from "react-native-reanimated";

import {
  type AvatarExpression,
  PLANNER_STATUS_LINES,
} from "../../constants/avatarExpressions";
import { MascotAvatar } from "./MascotAvatar";
import { SpeechBubble } from "./SpeechBubble";
import { FONT_FAMILY } from "../../constants/typography";

export interface AvatarLoadingScreenProps {
  /** Target trip destination name (e.g. "Rajasthan", "Kerala") */
  destination?: string;
  /** Rotating status lines to indicate progress */
  statusLines?: readonly string[] | string[];
  /** Theme accent color (defaults to Aarohi's #E8581A) */
  accent?: string;
  /** Mascot expression (defaults to "thinking") */
  expression?: AvatarExpression;
  /** Custom speech bubble message; overrides default destination copy */
  message?: string;
  /** Custom speaker title shown in the speech bubble */
  speakerName?: string;
  /** Test identifier */
  testID?: string;
  elapsedSeconds?: number;
  onCancel?: () => void;
  openingSavedTrip?: boolean;
}

const DEFAULT_ACCENT = "#E8581A";
const ROTATION_INTERVAL_MS = 2500;

function AvatarLoadingScreenComponent({
  destination,
  statusLines = PLANNER_STATUS_LINES,
  accent = DEFAULT_ACCENT,
  expression = "thinking",
  message,
  speakerName = "Aarohi · Travel Guide",
  testID = "avatar-loading-screen",
  elapsedSeconds,
  onCancel,
  openingSavedTrip = false,
}: AvatarLoadingScreenProps) {
  const [statusIndex, setStatusIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || !statusLines || statusLines.length <= 1) return;

    const timer = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % statusLines.length);
    }, ROTATION_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [statusLines, reduceMotion]);

  const defaultSpeech = destination
    ? `Crafting your perfect trip to ${destination}…`
    : "Crafting your perfect trip to India…";
  const displaySpeech = message ?? defaultSpeech;
  const currentStatusLine = statusLines[statusIndex % statusLines.length];

  return (
    <LinearGradient
      colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]}
      style={styles.container}
      testID={testID}
    >
      <SafeAreaView style={styles.content}>
        <View style={styles.centerSection}>
          <Text accessibilityRole="header" style={styles.title}>
            {openingSavedTrip ? "Opening your itinerary" : elapsedSeconds === undefined ? "Your itinerary" : "Building your itinerary"}
          </Text>
          {/* Centered Mascot Avatar */}
          <View style={styles.avatarWrapper}>
            <MascotAvatar
              expression={expression}
              size={110}
              showRing={true}
              ringColor={accent}
              testID={`${testID}-mascot`}
            />
          </View>

          {/* Speech Bubble */}
          <View style={styles.bubbleWrapper}>
            <SpeechBubble
              title={speakerName}
              message={displaySpeech}
              color={accent}
              position="center"
              style={styles.speechBubble}
              testID={`${testID}-speech`}
            />
          </View>

          {/* Rotating multi-agent status line */}
          {!openingSavedTrip && <View style={styles.statusBox}>
            <View style={styles.statusHeader}>
              <View style={[styles.statusDot, { backgroundColor: accent }]} />
              <Text style={styles.statusHeaderTitle}>Trip planner</Text>
            </View>

            <Animated.View
              key={statusIndex}
              entering={reduceMotion ? undefined : FadeIn.duration(300)}
              exiting={reduceMotion ? undefined : FadeOut.duration(200)}
              style={styles.statusLineContainer}
            >
              <Text style={styles.statusLineText}>{currentStatusLine}</Text>
            </Animated.View>
            {elapsedSeconds !== undefined && <Text style={styles.elapsed}>Elapsed {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, "0")} · Request still running</Text>}
            <Text style={styles.note}>These are planning topics, not live server stages.</Text>
          </View>}
          {onCancel && <Pressable accessibilityRole="button" accessibilityLabel={openingSavedTrip ? "Back to My Trips" : "Stop waiting and edit preferences"} onPress={onCancel} style={styles.cancel}>
            <Text style={styles.cancelTitle}>{openingSavedTrip ? "Back to My Trips" : "Stop waiting and edit preferences"}</Text>
            {!openingSavedTrip && <Text style={styles.cancelNote}>Inputs are kept. Server processing may continue.</Text>}
          </Pressable>}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  title: { color: "#FFF3DC", fontFamily: FONT_FAMILY.displayBold, fontSize: 30, textAlign: "center", marginBottom: 16 },
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  centerSection: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 360,
  },
  avatarWrapper: {
    marginBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  bubbleWrapper: {
    width: "100%",
    alignItems: "center",
    marginBottom: 28,
  },
  speechBubble: {
    width: "100%",
    maxWidth: 320,
  },
  statusBox: {
    width: "100%",
    backgroundColor: "rgba(10, 20, 36, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 8,
  },
  statusHeaderTitle: {
    color: "#7FB0E8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  statusLineContainer: {
    minHeight: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  statusLineText: {
    color: "#EAF3FF",
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 18,
  },
  elapsed: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", marginTop: 12, textAlign: "center" },
  note: { color: "#9CB2CA", fontSize: 11, marginTop: 5, textAlign: "center" },
  cancel: { backgroundColor: "#F6E8D6", borderRadius: 14, marginTop: 18, padding: 15, width: "100%" },
  cancelTitle: { color: "#173653", fontSize: 15, fontWeight: "800", textAlign: "center" },
  cancelNote: { color: "#546B7C", fontSize: 11, marginTop: 4, textAlign: "center" },
});

export const AvatarLoadingScreen = memo(AvatarLoadingScreenComponent);
export default AvatarLoadingScreen;
