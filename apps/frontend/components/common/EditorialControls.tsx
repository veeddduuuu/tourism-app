import { forwardRef, useState } from "react";
import {
  Pressable as NativePressable, TextInput as NativeInput, Platform, StyleSheet,
  type PressableProps, type TextInputProps, type View,
} from "react-native";
import { TOUCH_TARGET } from "../../constants/spacing";
import { GUIDE as G } from "../../constants/colors";
import { FONT_FAMILY } from "../../constants/typography";

export const focusStyle = Platform.select({
  web: { outlineStyle: "solid", outlineWidth: 3, outlineColor: G.focus, outlineOffset: 2, boxShadow: "0 0 0 2px white" } as const,
  default: { outlineWidth: 3, outlineColor: G.focus, outlineOffset: 2, boxShadow: "0 0 0 2px white" },
});

export const Pressable = forwardRef<View, PressableProps>(function EditorialPressable(
  { style, onFocus, onBlur, disabled: unavailable, accessibilityState, ...props }, ref,
) {
  const [focused, setFocused] = useState(false);
  const disabled = Boolean(unavailable || accessibilityState?.disabled);
  return (
    <NativePressable
      ref={ref}
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      accessibilityState={{ ...accessibilityState, disabled }}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={(state) => [
        styles.touch,
        typeof style === "function" ? style(state) : style,
        state.pressed && styles.pressed,
        disabled && styles.disabled,
        focused && !disabled && focusStyle,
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
      selectionColor={G.accent}
      placeholderTextColor={G.secondary}
      {...props}
      editable={editable}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, style, editable === false && styles.disabled, focused && focusStyle]}
    />
  );
});

const styles = StyleSheet.create({
  touch: { minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.55 },
  input: {
    minHeight: TOUCH_TARGET, backgroundColor: G.surface, color: G.text, borderColor: G.edge,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontFamily: FONT_FAMILY.sans,
  },
});
