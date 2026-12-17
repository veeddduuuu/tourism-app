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
import { TOUCH_TARGET } from "../../constants/spacing";
import { focusStyle } from "./EditorialControls";
import Animated, {
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";

interface Props extends PressableProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far the element shrinks while pressed. Default 0.96. */
  scaleTo?: number;
  /** Fire a light haptic tap on press. Default true. */
  haptic?: boolean;
  pressedColor?: string;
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
  pressedColor,
  onPress,
  onPressIn,
  onPressOut,
  onFocus,
  onBlur,
  accessibilityState,
  ...rest
}: Props) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const [focused, setFocused] = useState(false);
  const disabled = Boolean(rest.disabled || accessibilityState?.disabled);
  // Honor the OS "reduce motion" setting: keep the opacity cue, skip the scale.
  const osReduceMotion = useReducedMotion();
  const reduceMotion = useSuvidha().reducedMotion || osReduceMotion;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.65 : opacity.value,
  }));

  return (
      <AnimatedPressable
        accessibilityRole="button"
        {...rest}
        disabled={disabled}
        accessibilityState={{ ...accessibilityState, disabled }}
        style={[{ minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET }, style, pressed && pressedColor ? { backgroundColor: pressedColor } : null, animatedStyle, focused && !disabled && focusStyle]}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        onPress={(e) => {
          if (haptic && Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          onPress?.(e);
        }}
        onPressIn={(e) => {
          if (!reduceMotion) scale.value = withTiming(scaleTo, { duration: 150 });
          if (pressedColor) setPressed(true);
          else opacity.value = reduceMotion ? 0.85 : withTiming(0.85, { duration: 150 });
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          if (pressedColor) setPressed(false);
          scale.value = reduceMotion ? 1 : withTiming(1, { duration: 150 });
          opacity.value = reduceMotion ? 1 : withTiming(1, { duration: 150 });
          onPressOut?.(e);
        }}
      >
        {children}
      </AnimatedPressable>
  );
}
