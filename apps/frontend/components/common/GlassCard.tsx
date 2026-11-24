import React from "react";
import { StyleSheet, View, ViewProps } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";

/**
 * Real glassmorphism card: an actual BlurView of the content behind it,
 * layered with a translucent sheen gradient and a hairline highlight border
 * (bright on top, fading down) — the way glass catches light.
 */
export default function GlassCard({
  children,
  style,
  intensity = 28,
  ...rest
}: ViewProps & { intensity?: number }) {
  return (
    <View {...rest} style={[styles.container, style]}>
      <BlurView intensity={intensity} tint="dark" style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={["rgba(255,255,255,0.10)", "rgba(255,255,255,0.03)"]}
          style={StyleSheet.absoluteFill}
        />
      </BlurView>

      {/* Hairline light edge — top-lit glass rim */}
      <LinearGradient
        colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0.04)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.rim}
      />

      <View style={[styles.content, { zIndex: 1 }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "rgba(20,20,23,0.55)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.14)",
  },

  rim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },

  content: {
    // BlurView needs a positioned child; this keeps layout identical to a View
  },
});
