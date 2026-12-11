import { Image } from "expo-image";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { FONT_FAMILY } from "../../constants/typography";

const POSTER = require("../../assets/images/aaroh-travel-poster.jpg");

export default function PlannerBanner({ step, title, detail, compact = false }: {
  step?: string;
  title: string;
  detail: string;
  compact?: boolean;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 740;

  return (
    <View style={[styles.banner, wide && styles.wide, compact && wide && styles.compactWide]}>
      <View style={[styles.copy, wide && styles.wideCopy, compact && styles.compactCopy]}>
        {step && <Text style={styles.step}>{step}</Text>}
        <Text accessibilityRole="header" style={[styles.title, wide && styles.wideTitle]}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <Image source={POSTER} style={[styles.art, compact && styles.compactArt, wide && styles.wideArt]} contentFit="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: "#18234B", borderRadius: 20, overflow: "hidden" },
  wide: { flexDirection: "row", minHeight: 225 },
  compactWide: { minHeight: 175 },
  copy: { padding: 22, gap: 8 },
  wideCopy: { flex: 5, justifyContent: "center", padding: 26 },
  compactCopy: { padding: 17, gap: 5 },
  step: { fontFamily: FONT_FAMILY.sansBold, fontSize: 12, color: "#FFC84D" },
  title: { fontFamily: FONT_FAMILY.displayBold, color: "#FFF5DE", fontSize: 32 },
  wideTitle: { fontSize: 40 },
  detail: { fontFamily: FONT_FAMILY.sans, color: "#FFF5DE", fontSize: 15, lineHeight: 22 },
  art: { width: "100%", height: 112 },
  compactArt: { height: 64 },
  wideArt: { flex: 6, width: undefined, height: undefined },
});
