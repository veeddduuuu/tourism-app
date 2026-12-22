import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { EDITORIAL } from "../../constants/colors";
import React from "react";
import {
  KeyboardAvoidingView,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { FONT_FAMILY } from "../../constants/typography";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { Pressable } from "../common/EditorialControls";

const GOLD = EDITORIAL.marigold;
const CREAM = "#F6F1E7";

export default function AuthChrome({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { t, direction } = useAppLanguage();
  return (
    <View style={[styles.root, { direction }]}>
      <LinearGradient
        colors={[EDITORIAL.ink, EDITORIAL.deep, EDITORIAL.deep]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.brand}>
              <Pressable accessibilityLabel={t("back")} style={styles.back} onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}>
                <ArrowLeft size={21} color={EDITORIAL.ink} style={direction === "rtl" ? { transform: [{ scaleX: -1 }] } : undefined} />
              </Pressable>
              <Image source={require("../../assets/images/aaroh-mark-small.png")} style={styles.mark} />
              <Text style={styles.brandText}>Aaroh</Text>
            </View>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: EDITORIAL.deep },
  flex: { flex: 1 },
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: 26,
    paddingTop: 36,
    paddingBottom: 32,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 28,
  },
  mark: { width: 50, height: 50, borderRadius: 12 },
  back: { alignItems: "center", justifyContent: "center", backgroundColor: EDITORIAL.paper, borderRadius: 12 },
  brandText: {
    color: GOLD,
    fontSize: 26,
    fontFamily: FONT_FAMILY.displayBold,
  },
  title: {
    fontFamily: FONT_FAMILY.displayBold,
    color: CREAM,
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    color: "rgba(246,241,231,0.7)",
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 28,
  },
});
