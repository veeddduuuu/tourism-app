import React, { memo } from "react";
import {
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";

import { type AvatarExpression } from "../../constants/avatarExpressions";
import MascotAvatar from "./MascotAvatar";
import SpeechBubble from "./SpeechBubble";
import PressableScale from "../common/PressableScale";

export interface AvatarGuideOverlayProps {
  /** Target expression to display (defaults to "idle") */
  expression?: AvatarExpression;
  /** Contextual speech bubble message */
  message?: string;
  /** Floating corner position */
  position?: "bottom-right" | "bottom-left" | "top-right";
  /** Mascot diameter in pixels (defaults to 60) */
  size?: number;
  /** Accent ring & bubble highlight color (defaults to Aarohi's #FF6B35) */
  accent?: string;
  /** Optional tap callback on the mascot */
  onPress?: () => void;
  /** Optional action or dismissal callback */
  onDismiss?: () => void;
  /** Custom container style override */
  style?: StyleProp<ViewStyle>;
  /** Test identifier */
  testID?: string;
}

const DEFAULT_ACCENT = "#FF6B35"; // Aarohi's saffron-coral

function AvatarGuideOverlayComponent({
  expression = "idle",
  message,
  position = "bottom-right",
  size = 60,
  accent = DEFAULT_ACCENT,
  onPress,
  onDismiss,
  style,
  testID = "avatar-guide-overlay",
}: AvatarGuideOverlayProps) {
  const getPositionStyle = (): ViewStyle => {
    switch (position) {
      case "bottom-left":
        return { bottom: 24, left: 16, alignItems: "flex-start" };
      case "top-right":
        return { top: 60, right: 16, alignItems: "flex-end" };
      case "bottom-right":
      default:
        return { bottom: 24, right: 16, alignItems: "flex-end" };
    }
  };

  const bubblePosition = position === "bottom-left" ? "bottom-left" : "bottom-right";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, getPositionStyle(), style]}
      testID={testID}
    >
      {message ? (
        <View style={styles.bubbleWrap}>
          <SpeechBubble
            message={message}
            color={accent}
            position={bubblePosition}
            style={styles.speechBubble}
            onNext={onDismiss}
            nextLabel="Got it"
            testID={`${testID}-bubble`}
          />
        </View>
      ) : null}

      <Animated.View
        entering={FadeInDown.springify().damping(16)}
        exiting={FadeOutDown.duration(150)}
        style={styles.avatarWrap}
      >
        <PressableScale
          haptic={false}
          onPress={onPress}
          testID={`${testID}-avatar-pressable`}
        >
          <MascotAvatar
            expression={expression}
            size={size}
            showRing={true}
            ringColor={accent}
            testID={`${testID}-mascot`}
          />
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    zIndex: 999,
  },
  bubbleWrap: {
    marginBottom: 8,
    maxWidth: 260,
  },
  speechBubble: {
    maxWidth: 260,
  },
  avatarWrap: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 10,
  },
});

export const AvatarGuideOverlay = memo(AvatarGuideOverlayComponent);
export default AvatarGuideOverlay;
