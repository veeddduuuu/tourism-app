import { editorialStyles } from "../constants/editorialStyles";
import { EDITORIAL } from "../constants/colors";
import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInUp } from "react-native-reanimated";

import PressableScale from "../components/common/PressableScale";
import MascotAvatar from "../components/guide/MascotAvatar";
import SpeechBubble from "../components/guide/SpeechBubble";
import { useAppStore } from "../stores/appStore";
import { AAROHI_GUIDE_PROFILE } from "../constants/guides";
import { type AvatarExpression } from "../constants/avatarExpressions";

const SHOWCASE_EXPRESSIONS: { expr: AvatarExpression; label: string; quote: string }[] = [
  { expr: "waving", label: "Greeting", quote: "Namaste! I'm Aarohi, your travel guide." },
  { expr: "happy", label: "Joy", quote: "Great choice! Let's explore incredible India." },
  { expr: "thinking", label: "Planning", quote: "Crafting your perfect itinerary…" },
  { expr: "pointing", label: "Guide", quote: "Tap any state on the map to begin!" },
  { expr: "encouraging", label: "Encourage", quote: "Tell me your dream trip — I'll handle the rest." },
];

export default function GuideSelectorScreen() {
  const setGuide = useAppStore((s: any) => s.setGuide);
  const [activeExprIdx, setActiveExprIdx] = useState(0);

  const activeItem = SHOWCASE_EXPRESSIONS[activeExprIdx];
  const accent = AAROHI_GUIDE_PROFILE.color;

  const tap = () => Haptics.selectionAsync().catch(() => {});

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setGuide(AAROHI_GUIDE_PROFILE);
    router.replace("/state-selector" as any);
  };

  return (
    <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Animated.Text entering={FadeInDown} style={styles.kicker}>
            MEET YOUR COMPANION
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(60)} style={styles.title}>
            Meet Aarohi
          </Animated.Text>
          <Animated.Text entering={FadeInDown.delay(120)} style={styles.subtitle}>
            Your expressive, ever-present travel guide across India.
          </Animated.Text>

          {/* Interactive Mascot Avatar Stage */}
          <Animated.View entering={FadeIn.delay(160)} style={styles.stage}>
            <View style={styles.avatarWrapper}>
              <MascotAvatar
                expression={activeItem.expr}
                size={110}
                showRing={true}
                ringColor={accent}
              />
            </View>

            <SpeechBubble
              message={activeItem.quote}
              title="Aarohi · Travel Guide"
              color={accent}
              position="center"
              style={styles.speechBubble}
            />
          </Animated.View>

          {/* Expression Selector Playground */}
          <Animated.View entering={FadeInUp.delay(220)} style={styles.playground}>
            <Text style={styles.playgroundLabel}>TAP TO TEST EXPRESSIONS</Text>
            <View style={styles.chipRow}>
              {SHOWCASE_EXPRESSIONS.map((item, idx) => {
                const active = idx === activeExprIdx;
                return (
                  <PressableScale
                    key={item.expr}
                    haptic={false}
                    style={[
                      styles.chip,
                      active && { backgroundColor: accent, borderColor: accent },
                    ]}
                    onPress={() => {
                      tap();
                      setActiveExprIdx(idx);
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item.label}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          </Animated.View>

          {/* Features Card */}
          <Animated.View entering={FadeInUp.delay(280)} style={styles.card}>
            <Text style={styles.cardHeader}>Why Aarohi?</Text>

            <View style={styles.featureItem}>
              <Text style={styles.featureIcon}>🧭</Text>
              <View style={styles.featureContent}>
                <Text style={styles.featureTitle}>Deep Indian Cultural Knowledge</Text>
                <Text style={styles.featureBody}>
                  From local delicacies to sacred temples and historic monuments, Aarohi knows the soul of every region.
                </Text>
              </View>
            </View>

            <View style={styles.featureItem}>
              <Text style={styles.featureIcon}>⚡</Text>
              <View style={styles.featureContent}>
                <Text style={styles.featureTitle}>State-Driven Animated Presence</Text>
                <Text style={styles.featureBody}>
                  Reacts in real-time as your itineraries are generated, celebrating successes and guiding you at every step.
                </Text>
              </View>
            </View>

            <View style={styles.featureItem}>
              <Text style={styles.featureIcon}>🎒</Text>
              <View style={styles.featureContent}>
                <Text style={styles.featureTitle}>Personalized Multi-Agent Planner</Text>
                <Text style={styles.featureBody}>
                  Balances transit pacing, verified heritage stays, and daily budgets tailored precisely to your style.
                </Text>
              </View>
            </View>
          </Animated.View>

          <PressableScale
            style={[styles.cta, { backgroundColor: accent }]}
            onPress={handleContinue}
          >
            <Text style={styles.ctaText}>Begin Journey with Aarohi →</Text>
          </PressableScale>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40 },

  kicker: {
    color: "#7FB0E8",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 10,
    textAlign: "center",
  },
  title: {
    color: "white",
    fontSize: 32,
    textAlign: "center",
    marginTop: 6,
    ...editorialStyles.title,
  },
  subtitle: {
    color: "#B9D2EE",
    fontSize: 15,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 12,
    ...editorialStyles.subtitle,
  },

  stage: {
    alignItems: "center",
    marginTop: 24,
    marginBottom: 16,
    ...editorialStyles.topFrame,
  },
  avatarWrapper: {
    marginBottom: 16,
  },
  speechBubble: {
    width: "100%",
    maxWidth: 320,
  },

  playground: {
    marginTop: 14,
    alignItems: "center",
  },
  playgroundLabel: {
    color: "#7FB0E8",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  chip: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  chipText: {
    color: "#C9DCF2",
    fontWeight: "700",
    fontSize: 13,
    ...editorialStyles.register,
  },
  chipTextActive: {
    color: "white",
  },

  card: {
    padding: 18,
    marginTop: 22,
    ...editorialStyles.cultureCard,
  },
  cardHeader: {
    color: "white",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 14,
  },
  featureItem: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  featureIcon: {
    fontSize: 22,
    marginTop: 2,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
  },
  featureBody: {
    color: "#C9DCF2",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },

  cta: {
    marginTop: 24,
    paddingVertical: 17,
    borderRadius: 30,
    alignItems: "center",
    shadowColor: "#E8581A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  ctaText: {
    color: "white",
    fontWeight: "800",
    fontSize: 17,
  },
});
