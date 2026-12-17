import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import PressableScale from "./PressableScale";
import Text from "./ReadableText";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  icon?: React.ReactNode;
}

export default function Button({
  title, onPress, loading = false, disabled, variant = "primary", icon,
}: ButtonProps) {
  const primary = variant === "primary";
  const color = primary ? G.inverse : variant === "danger" ? G.danger : G.action;
  return (
    <PressableScale
      style={[styles.button, styles[variant]]}
      pressedColor={primary ? G.pressed : G.subtle}
      onPress={onPress}
      disabled={loading || disabled || !onPress}
      accessibilityLabel={title}
      accessibilityState={{ busy: loading }}
    >
      <View style={[styles.label, loading && styles.hidden]}>
        {icon}
        <Text style={[styles.text, { color }]}>{title}</Text>
      </View>
      {loading && <ActivityIndicator style={StyleSheet.absoluteFill} color={color} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    maxWidth: "100%", paddingVertical: 12, paddingHorizontal: 16, borderRadius: 14,
    alignItems: "center", justifyContent: "center", borderWidth: 1,
  },
  primary: { backgroundColor: G.action, borderColor: G.action, minHeight: 52 },
  secondary: { backgroundColor: G.surface, borderColor: G.edge },
  danger: { backgroundColor: G.surface, borderColor: G.danger },
  label: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%" },
  hidden: { opacity: 0 },
  text: { ...typeStyles.action, flexShrink: 1, textAlign: "center" },
});
