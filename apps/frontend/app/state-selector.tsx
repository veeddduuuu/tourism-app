import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useTourVisit } from "../components/tour/TourProvider";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from "expo-router";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import { ChevronDown, Pause, Play, Search } from "lucide-react-native";

import IndiaMap from "../components/map/IndiaMap";
import { PlanningDesk, DeskButton, desk } from "../components/trip/PlanningDesk";
import Text from "../components/common/ReadableText";
import { GUIDE as G } from "../constants/colors";
import { matchesRegion, regionNames } from "../lib/regions";
import { INDIA_STATES } from "../constants/indiaMap";
import { useAppStore } from "../stores/appStore";
import { useAvatar } from "../hooks/useAvatar";

// Folk-song tracks per state. Drop an mp3 into assets/audio and map it here to
// enable playback for that state. Only Maharashtra ships with audio for now.
const AUDIO_TRACKS: Record<string, number> = {
  Maharashtra: require("../assets/audio/maharashtra.mp3"),
};

const GREETINGS: Record<string, string> = {
  Kerala: "🌴 Namaskaram!",
  Goa: "🏖️ Welcome to the coast!",
  Karnataka: "🌸 Namaskara!",
  "Tamil Nadu": "🙏 Vanakkam!",
  Gujarat: "🙏 Kem Cho!",
  Rajasthan: "🐪 Khamma Ghani!",
  Maharashtra: "🙏 Namaskar!",
  Delhi: "❤️ Dilli welcomes you!",
  Assam: "🌿 Nomoskar!",
  Punjab: "🪯 Sat Sri Akal!",
  "Jammu & Kashmir": "🏔️ Aadab!",
  "Madhya Pradesh": "🙏 Namaste!",
  "Uttar Pradesh": "🙏 Namaste!",
  Telangana: "🙏 Namaskaram!",
  "Andhra Pradesh": "🙏 Namaskaram!",
  Odisha: "🙏 Namaskar!",
  "West Bengal": "🙏 Nomoshkar!",
  Bihar: "🙏 Pranam!",
  Uttarakhand: "🏔️ Namaste!",
  "Himachal Pradesh": "⛰️ Namaste!",
  Jharkhand: "🙏 Johar!",
  Chhattisgarh: "🙏 Namaskar!",
  Haryana: "🙏 Ram Ram!",
  Sikkim: "🏔️ Khamri!",
  Nagaland: "🌄 Kuknalim!",
  Manipur: "🙏 Khurumjari!",
  Meghalaya: "☁️ Khublei!",
  Tripura: "🙏 Nomoskar!",
  Mizoram: "⛰️ Chibai!",
  "Arunachal Pradesh": "🌄 Namaste!",
};

export default function StateSelector() {
  const { t } = useAppLanguage();
  useTourVisit("plan");
  // Forwarded to the planner (e.g. a festival's month) to pre-fill dates.
  const { month } = useLocalSearchParams<{ month?: string }>();
  const setDestinationState = useAppStore((state) => state.setDestinationState);
  const [selected, setSelected] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const hasTrack = selected ? Boolean(AUDIO_TRACKS[selected]) : false;

  async function stopFolk() {
    if (soundRef.current) {
      try {
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
    setIsPlaying(false);
  }

  async function playFolk(state: string) {
    await stopFolk();
    const src = AUDIO_TRACKS[state];
    if (!src) return;
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync(src, {
        shouldPlay: true,
        isLooping: true,
      });
      soundRef.current = sound;
      setIsPlaying(true);
    } catch (err) {
      console.log("folk audio error:", err);
      setIsPlaying(false);
    }
  }

  async function togglePlay() {
    const sound = soundRef.current;
    if (!sound) {
      if (selected) playFolk(selected);
      return;
    }
    const status = await sound.getStatusAsync();
    if (!status.isLoaded) return;
    if (status.isPlaying) {
      await sound.pauseAsync();
      setIsPlaying(false);
    } else {
      await sound.playAsync();
      setIsPlaying(true);
    }
  }

  const avatar = useAvatar();

  useEffect(() => {
    avatar.react("onboardingState");
    return () => {
      stopFolk();
    };
  }, []);

  const handleSelect = (name: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelected(name);
    // Persist the choice globally so any screen can read the destination state.
    setDestinationState(name);

    avatar.setExpression("pointing");
    avatar.speak(GREETINGS[name] ?? `Welcome to ${name}!`);
  };


  const [query, setQuery] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const states = regionNames(INDIA_STATES, []).filter(name => matchesRegion(name, query));
  function continueToDetails() {
    if (!selected) return;
    void stopFolk();
    router.push({ pathname: "/trip-preferences", params: month ? { month } : {} });
  }

  return (
    <PlanningDesk title={t("screenPlanATrip")} heading="Choose where to go"
      onBack={() => router.canGoBack() ? router.back() : router.replace("/my-trips")}
      footer={<>
        <Text accessibilityLiveRegion="polite" style={desk.note}>{selected ?? "Choose a destination"}</Text>
        <DeskButton title={t("screenSetTripDetails")} disabled={!selected} onPress={continueToDetails} />
      </>}>
      <DeskButton title={t("screenPlanWithAarohi")} quiet onPress={() =>
        router.push({ pathname: "/plan-with-aarohi", params: month ? { month } : {} })} />
      <View style={styles.search}>
        <TextInput accessibilityLabel={t("screenSearchForAStateOrTerritory")} placeholder={t("screenSearchStatesAndTerritories")}
          style={[desk.input, { paddingRight: 40 }]} value={query} onChangeText={setQuery} autoCorrect={false} />
        <Search size={20} color={G.action} style={styles.icon} pointerEvents="none" />
      </View>
      <Pressable accessibilityLabel={t("screenPickFromTheMap")} accessibilityState={{ expanded: mapOpen }} aria-expanded={mapOpen}
        onPress={() => setMapOpen(!mapOpen)} style={styles.row}>
        <Text style={desk.label}>{t("screenPickFromTheMap")}</Text><ChevronDown size={20} color={G.action} />
      </Pressable>
      {mapOpen && <IndiaMap selected={selected} onSelect={handleSelect} />}
      {selected && hasTrack && <Pressable accessibilityLabel={isPlaying ? t("screenPauseFolkMusic") : t("screenPlayFolkMusic")}
        style={styles.row} onPress={() => void togglePlay()}>
        <Text style={desk.label}>{isPlaying ? t("screenPauseFolkMusic") : t("screenPlayFolkMusic")}</Text>
        {isPlaying ? <Pause size={20} color={G.action} /> : <Play size={20} color={G.action} />}
      </Pressable>}
      <View style={{ gap: 4 }}>
        {states.map(name => <Pressable key={name} accessibilityLabel={name}
          accessibilityState={{ selected: selected === name }} aria-pressed={selected === name}
          style={[styles.row, selected === name && { backgroundColor: G.subtle, borderColor: G.action }]}
          onPress={() => handleSelect(name)}>
          <Text style={desk.label}>{name}</Text>
        </Pressable>)}
        {!states.length && <Text style={desk.note}>{t("screenNoMatchingDestinationsTryAnotherName")}</Text>}
      </View>
    </PlanningDesk>
  );
}

const styles = StyleSheet.create({
  search: { justifyContent: "center" },
  icon: { position: "absolute", right: 12 },
  row: { backgroundColor: G.surface, borderWidth: 1, borderColor: G.line, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
