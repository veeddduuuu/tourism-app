import React, { useState } from "react";
import { useSuvidha } from "../../stores/suvidhaStore";
import {
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { focusStyle } from "./EditorialControls";
import Animated, {
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";

interface Props extends PressableProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far the element shrinks while pressed. Default 0.96. */
  scaleTo?: number;
  /** Fire a light haptic tap on press. Default true. */
  haptic?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Animate the pressable itself so flex, position and dimensions belong to
 * the element its parent lays out. An extra wrapper breaks card grids.
 */
export default function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  haptic = true,
  onPress,
  onPressIn,
  onPressOut,
  onFocus,
  onBlur,
  accessibilityState,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const [focused, setFocused] = useState(false);
  const disabled = Boolean(rest.disabled || accessibilityState?.disabled);
  // Honor the OS "reduce motion" setting: keep the opacity cue, skip the scale.
  const osReduceMotion = useReducedMotion();
  const reduceMotion = useSuvidha().reducedMotion || osReduceMotion;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.56 : opacity.value,
  }));

  return (
      <AnimatedPressable
        accessibilityRole="button"
        {...rest}
        disabled={disabled}
        accessibilityState={{ ...accessibilityState, disabled }}
        style={[{ minHeight: 44, minWidth: 44 }, style, animatedStyle, focused && focusStyle]}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        onPress={(e) => {
          if (haptic && Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          onPress?.(e);
        }}
        onPressIn={(e) => {
          if (!reduceMotion) scale.value = withSpring(scaleTo, { damping: 15, stiffness: 260 });
          opacity.value = reduceMotion ? 0.85 : withTiming(0.85, { duration: 90 });
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scale.value = reduceMotion ? 1 : withSpring(1, { damping: 15, stiffness: 260 });
          opacity.value = reduceMotion ? 1 : withTiming(1, { duration: 120 });
          onPressOut?.(e);
        }}
      >
        {children}
      </AnimatedPressable>
  );
}
