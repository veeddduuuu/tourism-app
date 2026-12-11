import React from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
} from "react-native";
import { EDITORIAL as E } from "../../constants/colors";
import { FONT_FAMILY } from "../../constants/typography";
import PressableScale from "./PressableScale";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  loading?: boolean;
}

export default function Button({
  title,
  onPress,
  loading = false,
}: ButtonProps) {
  return (
    <PressableScale
      style={styles.button}
      onPress={onPress}
      disabled={loading || !onPress}
      accessibilityLabel={title}
      accessibilityState={{ busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={E.ink} />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: E.marigold,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  text: {
    color: E.ink,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 16,
  },
});
