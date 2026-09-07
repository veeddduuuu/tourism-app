import React, { memo } from "react";
import {
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";

import {
  type AvatarExpression,
  isGifExpression,
} from "../../constants/avatarExpressions";
import { getMascotExpression } from "../../constants/mascotArt";

export interface MascotAvatarProps {
  /** Target expression to display (defaults to "idle") */
  expression?: AvatarExpression;
  /** Avatar diameter in pixels (defaults to 80) */
  size?: number;
  /** Optional custom container style */
  style?: StyleProp<ViewStyle>;
  /** Whether to show a colored accent ring around the avatar */
  showRing?: boolean;
  /** Ring accent color (defaults to Aarohi's #FF6B35) */
  ringColor?: string;
  /** Screen reader accessibility label */
  accessibilityLabel?: string;
  /** Test identifier */
  testID?: string;
}

const DEFAULT_RING_COLOR = "#FF6B35"; // Aarohi's signature saffron-coral

/** Static PNG replacement map when Reduce Motion OS preference is enabled */
export const REDUCED_MOTION_MAP: Record<AvatarExpression, AvatarExpression> = {
  idle: "happy",
  thinking: "curious",
  waving: "encouraging",
  talking: "happy",
  celebrating: "proud",
  searching: "curious",
  dancing: "happy",
  typing: "determined",
  happy: "happy",
  confused: "confused",
  pointing: "pointing",
  encouraging: "encouraging",
  proud: "proud",
  curious: "curious",
  sad: "sad",
  love: "love",
  cool: "cool",
  mindblown: "mindblown",
  grateful: "grateful",
  nervous: "nervous",
  determined: "determined",
  sleepy: "sleepy",
  surprised: "surprised",
};

/** Screen reader dynamic descriptions */
export const EXPRESSION_DESCRIPTIONS: Record<AvatarExpression, string> = {
  idle: "resting peacefully",
  thinking: "thinking and planning your itinerary",
  waving: "waving cheerfully to greet you",
  talking: "speaking travel advice",
  celebrating: "celebrating your trip plan",
  searching: "searching destinations",
  dancing: "dancing in celebration",
  typing: "drafting trip recommendations",
  happy: "smiling happily",
  confused: "wondering what went wrong",
  pointing: "pointing to highlight a destination",
  encouraging: "giving an encouraging thumbs up",
  proud: "standing proud with your completed plan",
  curious: "curiously exploring options",
  sad: "looking sad with no results",
  love: "showing love for your saved favorite",
  cool: "wearing stylish sunglasses for adventure",
  mindblown: "astonished by an incredible discovery",
  grateful: "offering humble Namaste gratitude",
  nervous: "patiently waiting during a long plan calculation",
  determined: "determined to retry and find your trip",
  sleepy: "resting peacefully late at night",
  surprised: "pleasantly surprised",
};

function MascotAvatarComponent({
  expression = "idle",
  size = 80,
  style,
  showRing = false,
  ringColor = DEFAULT_RING_COLOR,
  accessibilityLabel,
  testID = "mascot-avatar",
}: MascotAvatarProps) {
  const reducedMotion = useReducedMotion();
  const effectiveExpression =
    reducedMotion && isGifExpression(expression)
      ? REDUCED_MOTION_MAP[expression]
      : expression;

  const imageSource = getMascotExpression(effectiveExpression);
  const ringPadding = 3;
  const ringWidth = 2.5;
  const outerSize = showRing ? size + (ringPadding + ringWidth) * 2 : size;

  const accessibleText =
    accessibilityLabel ??
    `Aarohi, travel guide mascot, ${EXPRESSION_DESCRIPTIONS[expression] ?? expression}`;

  const avatarImage = (
    <Image
      source={imageSource}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
      }}
      contentFit="cover"
      transition={reducedMotion ? 0 : 150}
      accessible={true}
      accessibilityRole="image"
      accessibilityLabel={accessibleText}
      testID={`${testID}-image`}
    />
  );

  if (showRing) {
    return (
      <Animated.View
        entering={reducedMotion ? undefined : FadeIn.duration(200)}
        style={[
          styles.ringContainer,
          {
            width: outerSize,
            height: outerSize,
            borderRadius: outerSize / 2,
            borderColor: ringColor,
            borderWidth: ringWidth,
            padding: ringPadding,
          },
          style,
        ]}
        accessible={false}
        testID={testID}
      >
        {avatarImage}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeIn.duration(200)}
      style={[{ width: size, height: size, borderRadius: size / 2 }, style]}
      accessible={false}
      testID={testID}
    >
      {avatarImage}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ringContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
});

export const MascotAvatar = memo(MascotAvatarComponent);
export default MascotAvatar;
