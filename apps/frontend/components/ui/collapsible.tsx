import { PropsWithChildren, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import PressableScale from "../common/PressableScale";
import { EDITORIAL as E } from "../../constants/colors";
import { FONT_FAMILY } from "../../constants/typography";

import { IconSymbol } from "./icon-symbol";
import COLORS from "../../constants/colors";
import { useColorScheme } from "../../hooks/use-color-scheme";

export function Collapsible({ children, title }: PropsWithChildren & { title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  // The app is dark-only (useColorScheme always answers "dark").
  const iconColor = useColorScheme() === "dark" ? COLORS.text : COLORS.subtitle;

  return (
    <View>
      <PressableScale
        style={styles.heading}
        onPress={() => setIsOpen((value) => !value)}
        accessibilityState={{ expanded: isOpen }}
      >
        <IconSymbol
          name="chevron.right"
          size={18}
          weight="medium"
          color={iconColor}
          style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}
        />

        <Text style={styles.title}>{title}</Text>
      </PressableScale>
      {isOpen ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: E.panel,
    borderRadius: 10,
    padding: 10,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 16,
  },
  content: {
    marginTop: 6,
    marginLeft: 24,
  },
});
