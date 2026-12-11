import { forwardRef, useState } from "react";
import {
  Pressable as NativePressable, TextInput as NativeInput, Platform, StyleSheet,
  type PressableProps, type TextInputProps, type View,
} from "react-native";
import { EDITORIAL as E } from "../../constants/colors";
import { FONT_FAMILY } from "../../constants/typography";

export const focusStyle = Platform.select({
  web: { outlineStyle: "solid", outlineWidth: 3, outlineColor: E.marigold, outlineOffset: -3 } as const,
  default: { borderColor: E.marigold },
});

export const Pressable = forwardRef<View, PressableProps>(function EditorialPressable(
  { style, onFocus, onBlur, disabled, ...props }, ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <NativePressable
      ref={ref}
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={(state) => [
        styles.touch,
        typeof style === "function" ? style(state) : style,
        state.pressed && styles.pressed,
        disabled && styles.disabled,
        focused && focusStyle,
      ]}
    />
  );
});

export const TextInput = forwardRef<NativeInput, TextInputProps>(function EditorialInput(
  { style, onFocus, onBlur, editable, ...props }, ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <NativeInput
      ref={ref}
      selectionColor={E.coral}
      placeholderTextColor="#686D81"
      {...props}
      editable={editable}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, style, editable === false && styles.disabled, focused && focusStyle]}
    />
  );
});

const styles = StyleSheet.create({
  touch: { minHeight: 44, minWidth: 44 },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.55 },
  input: {
    minHeight: 46, backgroundColor: E.card, color: E.ink, borderColor: E.border,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: FONT_FAMILY.sans,
  },
});
