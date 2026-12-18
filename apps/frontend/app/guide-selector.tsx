import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Check, Volume2, VolumeX } from "lucide-react-native";

import { Pressable } from "../components/common/EditorialControls";
import Text from "../components/common/ReadableText";
import { DeskButton, PlanningDesk, desk } from "../components/trip/PlanningDesk";
import { MascotAvatar } from "../components/guide/MascotAvatar";
import { GUIDE as G } from "../constants/colors";
import { buildAvatar, GUIDES, type GuideCharacter } from "../constants/guides";
import {
  readGuidePreferences,
  resetGuideTipHistory,
  resolveGuideCharacter,
  setGuideMuted,
  setSelectedGuide,
  writeGuidePreferences,
  type GuidePreferences,
} from "../lib/guideTips";
import { useAppStore } from "../stores/appStore";

export default function GuideSelectorScreen() {
  const setGuide = useAppStore((s) => s.setGuide);
  const activePlan = useAppStore((s) => s.activePlan);
  const [prefs, setPrefs] = useState<GuidePreferences>(() => readGuidePreferences());
  const [notice, setNotice] = useState("");

  const current = resolveGuideCharacter(prefs.guideId);

  function savePrefs(next: GuidePreferences, message: string) {
    writeGuidePreferences(next);
    setPrefs(next);
    setNotice(message);
  }

  function pickGuide(character: GuideCharacter) {
    void Haptics.selectionAsync().catch(() => {});
    const next = setSelectedGuide(prefs, character.id);
    setGuide({
      ...character,
      gender: character.defaultGender,
      ageGroup: "adult",
      avatar: buildAvatar(character.defaultGender, "adult"),
    });
    savePrefs(next, `${character.name} (${character.role}) is now your active guide.`);
  }

  function toggleMute() {
    void Haptics.selectionAsync().catch(() => {});
    const next = setGuideMuted(prefs, !prefs.muted);
    savePrefs(
      next,
      next.muted
        ? "Proactive tips muted. Tap your guide in the corner whenever you want help."
        : "Proactive tips enabled (at most once per session with a 24-hour cooldown).",
    );
  }

  function resetTips() {
    void Haptics.selectionAsync().catch(() => {});
    const next = resetGuideTipHistory(prefs);
    savePrefs(next, "Dismissed tips and retired feature previews have been restored.");
  }

  function continueFlow() {
    void Haptics.selectionAsync().catch(() => {});
    setGuide({
      ...current,
      gender: current.defaultGender,
      ageGroup: "adult",
      avatar: buildAvatar(current.defaultGender, "adult"),
    });
    if (router.canGoBack()) router.back();
    else router.replace("/state-selector");
  }

  const hiddenCount = prefs.dismissedIds.length + prefs.usedFeatureIds.length;

  return (
    <PlanningDesk
      title="Guide preferences"
      heading={`Meet ${current.name}`}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/trips"))}
      footer={
        <DeskButton
          title={`Continue with ${current.name}`}
          onPress={continueFlow}
        />
      }
    >
      <View style={[desk.surface, styles.hero]}>
        <MascotAvatar expression="waving" size={112} showRing ringColor={current.color} />
        <Text style={desk.label}>
          {current.totem} {current.name} · {current.role}
        </Text>
        <Text style={[desk.text, styles.centerText]}>{current.greeting}</Text>
        <Text style={[desk.note, styles.centerText]}>
          One guide sits quietly in the bottom-right corner. Cultural questions route to Ask Bharat
          and itinerary changes route to Trip Planner.
        </Text>
      </View>

      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={[desk.note, styles.notice]}>
          {notice}
        </Text>
      )}

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Choose your guide
        </Text>
        {GUIDES.map((character) => {
          const selected = character.id === current.id;
          return (
            <Pressable
              key={character.id}
              accessibilityRole="radio"
              accessibilityLabel={`${character.name}, ${character.role}`}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => pickGuide(character)}
              style={[desk.surface, styles.guideCard, selected && styles.guideSelected]}
            >
              <View style={[styles.totemBadge, { backgroundColor: character.color + "22", borderColor: character.color }]}>
                <Text style={styles.totemEmoji}>{character.totem}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={desk.label}>
                  {character.name} · {character.role}
                </Text>
                <Text style={desk.note}>{character.greeting}</Text>
              </View>
              {selected ? (
                <View style={styles.checkCircle}>
                  <Check size={16} color={G.inverse} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View style={[desk.surface, styles.section]}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Proactive tips & notifications
        </Text>
        <Text style={desk.note}>
          Unsolicited tips appear at most once per session with a 24-hour cooldown and stay hidden
          during forms and active navigation.
        </Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Mute proactive guide tips"
          accessibilityState={{ checked: prefs.muted }}
          onPress={toggleMute}
          style={[styles.toggleRow, prefs.muted && styles.toggleRowActive]}
        >
          {prefs.muted ? <VolumeX size={20} color={G.action} /> : <Volume2 size={20} color={G.action} />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={desk.label}>{prefs.muted ? "Proactive tips are muted" : "Proactive tips are on"}</Text>
            <Text style={desk.note}>
              {prefs.muted
                ? "Your guide will only open when you tap it."
                : "Feature previews retire automatically once you try them."}
            </Text>
          </View>
        </Pressable>
        <Text style={desk.note}>
          Dismissed tips: {prefs.dismissedIds.length} · Retired introductions: {prefs.usedFeatureIds.length}
        </Text>
        {hiddenCount > 0 || prefs.muted ? (
          <DeskButton quiet title="Reset dismissed tips" onPress={resetTips} />
        ) : null}
      </View>

      <View style={[desk.surface, styles.section]}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Direct handoffs
        </Text>
        <DeskButton
          quiet
          title="Ask a cultural question (Ask Bharat)"
          onPress={() =>
            router.push({
              pathname: "/ask-bharat",
              params: activePlan?.destination ? { city: activePlan.destination } : undefined,
            } as never)
          }
        />
        <DeskButton
          quiet
          title={activePlan ? "Edit current trip in Planner" : "Plan a new trip"}
          onPress={() => router.push((activePlan ? "/trip-chat" : "/plan-with-aarohi") as never)}
        />
      </View>
    </PlanningDesk>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: 10, paddingVertical: 18 },
  centerText: { textAlign: "center" },
  notice: { color: G.action, backgroundColor: G.subtle, padding: 10, borderRadius: 10 },
  section: { gap: 10 },
  sectionTitle: { ...desk.label, fontSize: 18, lineHeight: 24 },
  guideCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  guideSelected: { borderColor: G.action, backgroundColor: G.subtle },
  totemBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  totemEmoji: { fontSize: 20 },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: G.action,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
    minHeight: 52,
  },
  toggleRowActive: {
    borderColor: G.action,
    backgroundColor: G.subtle,
  },
});
