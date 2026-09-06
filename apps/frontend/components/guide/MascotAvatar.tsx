import React, { memo } from "react";
import {
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import Animated, { FadeIn } from "react-native-reanimated";

import { type AvatarExpression } from "../../constants/avatarExpressions";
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

function MascotAvatarComponent({
  expression = "idle",
  size = 80,
  style,
  showRing = false,
  ringColor = DEFAULT_RING_COLOR,
  accessibilityLabel,
  testID = "mascot-avatar",
}: MascotAvatarProps) {
  const imageSource = getMascotExpression(expression);
  const ringPadding = 3;
  const ringWidth = 2.5;
  const outerSize = showRing ? size + (ringPadding + ringWidth) * 2 : size;

  const accessibleText =
    accessibilityLabel ?? `Aarohi, travel guide mascot with ${expression} expression`;

  const avatarImage = (
    <Image
      source={imageSource}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
      }}
      contentFit="cover"
      transition={150}
      accessibilityRole="image"
      accessibilityLabel={accessibleText}
      testID={`${testID}-image`}
    />
  );

  if (showRing) {
    return (
      <Animated.View
        entering={FadeIn.duration(200)}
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
        testID={testID}
      >
        {avatarImage}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      style={[{ width: size, height: size, borderRadius: size / 2 }, style]}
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
