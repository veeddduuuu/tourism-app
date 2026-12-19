import React, { memo } from "react";
import {
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";

import PressableScale from "../common/PressableScale";

export interface SpeechBubbleProps {
  /** The message text to display inside the bubble */
  message: string;
  /** Optional title or speaker label (e.g. "Aarohi · Travel Guide") */
  title?: string;
  /** Accent border and title color (defaults to Aarohi's #E8581A) */
  color?: string;
  /** Callback when "Next tip" or action button is tapped */
  onNext?: () => void;
  /** Custom label for the action button (defaults to "Next tip →") */
  nextLabel?: string;
  /** Optional bubble corner position hint */
  position?: "bottom-right" | "bottom-left" | "top" | "center";
  /** Optional dismiss callback */
  onDismiss?: () => void;
  /** Optional container style override */
  style?: StyleProp<ViewStyle>;
  /** Optional text style override for the message */
  textStyle?: StyleProp<TextStyle>;
  /** Optional children rendered below the message (e.g. quick handoff actions) */
  children?: React.ReactNode;
  /** Optional testID */
  testID?: string;
}

const DEFAULT_ACCENT = "#E8581A"; // Aarohi's saffron-coral

function SpeechBubbleComponent({
  message,
  title,
  color = DEFAULT_ACCENT,
  onNext,
  nextLabel = "Next tip →",
  position = "center",
  onDismiss,
  style,
  textStyle,
  children,
  testID = "speech-bubble",
}: SpeechBubbleProps) {
  const getCornerRadiusStyle = (): ViewStyle => {
    switch (position) {
      case "bottom-right":
        return { borderBottomRightRadius: 4 };
      case "bottom-left":
        return { borderBottomLeftRadius: 4 };
      case "top":
        return { borderTopLeftRadius: 4 };
      case "center":
      default:
        return { borderRadius: 18 };
    }
  };

  const a11yLabel = title ? `${title}: ${message}` : message;

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(16)}
      exiting={FadeOutDown.duration(150)}
      accessible={true}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={a11yLabel}
      style={[
        styles.bubble,
        getCornerRadiusStyle(),
        { borderColor: color },
        style,
      ]}
      testID={testID}
    >
      {title ? (
        <Text style={[styles.name, { color }]}>{title}</Text>
      ) : null}

      <Text style={[styles.msg, textStyle]}>{message}</Text>

      {children}

      {onNext ? (
        <PressableScale haptic={false} onPress={onNext}>
          <Text style={[styles.more, { color }]}>{nextLabel}</Text>
        </PressableScale>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: 280,
    backgroundColor: "#23325D",
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 12,
  },
  name: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
    marginBottom: 5,
  },
  msg: {
    color: "#EDF2F8",
    fontSize: 14,
    lineHeight: 20,
  },
  more: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10,
    textAlign: "right",
  },
});

export const SpeechBubble = memo(SpeechBubbleComponent);
export default SpeechBubble;
