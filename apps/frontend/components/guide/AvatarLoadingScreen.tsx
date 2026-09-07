import React, { memo, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import {
  type AvatarExpression,
  PLANNER_STATUS_LINES,
} from "../../constants/avatarExpressions";
import MascotAvatar from "./MascotAvatar";
import SpeechBubble from "./SpeechBubble";

export interface AvatarLoadingScreenProps {
  /** Target trip destination name (e.g. "Rajasthan", "Kerala") */
  destination?: string;
  /** Rotating status lines to indicate progress */
  statusLines?: readonly string[] | string[];
  /** Theme accent color (defaults to Aarohi's #FF6B35) */
  accent?: string;
  /** Mascot expression (defaults to "thinking") */
  expression?: AvatarExpression;
  /** Custom speech bubble message; overrides default destination copy */
  message?: string;
  /** Custom speaker title shown in the speech bubble */
  speakerName?: string;
  /** Test identifier */
  testID?: string;
}

const DEFAULT_ACCENT = "#FF6B35";
const ROTATION_INTERVAL_MS = 2500;

function AvatarLoadingScreenComponent({
  destination,
  statusLines = PLANNER_STATUS_LINES,
  accent = DEFAULT_ACCENT,
  expression = "thinking",
  message,
  speakerName = "Aarohi · Travel Guide",
  testID = "avatar-loading-screen",
}: AvatarLoadingScreenProps) {
  const [statusIndex, setStatusIndex] = useState(0);

  useEffect(() => {
    if (!statusLines || statusLines.length <= 1) return;

    const timer = setInterval(() => {
      setStatusIndex((prev) => (prev + 1) % statusLines.length);
    }, ROTATION_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [statusLines]);

  const defaultSpeech = destination
    ? `Crafting your perfect trip to ${destination}…`
    : "Crafting your perfect trip to India…";
  const displaySpeech = message ?? defaultSpeech;
  const currentStatusLine = statusLines[statusIndex % statusLines.length];

  return (
    <LinearGradient
      colors={["#04122A", "#0A2E5C", "#123E78"]}
      style={styles.container}
      testID={testID}
    >
      <SafeAreaView style={styles.content}>
        <View style={styles.centerSection}>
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
          <View style={styles.statusBox}>
            <View style={styles.statusHeader}>
              <View style={[styles.statusDot, { backgroundColor: accent }]} />
              <Text style={styles.statusHeaderTitle}>Multi-Agent Planner</Text>
            </View>

            <Animated.View
              key={statusIndex}
              entering={FadeIn.duration(300)}
              exiting={FadeOut.duration(200)}
              style={styles.statusLineContainer}
            >
              <Text style={styles.statusLineText}>{currentStatusLine}</Text>
            </Animated.View>
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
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
});

export const AvatarLoadingScreen = memo(AvatarLoadingScreenComponent);
export default AvatarLoadingScreen;
