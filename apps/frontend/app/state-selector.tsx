import { useTourVisit } from "../components/tour/TourProvider";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import { ArrowLeft, ArrowRight, Pause, Play, Search } from "lucide-react-native";

import IndiaMap from "../components/map/IndiaMap";
import PressableScale from "../components/common/PressableScale";
import PlannerBanner from "../components/home/PlannerBanner";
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
  const search = query.trim().toLowerCase();
  const matches = INDIA_STATES.filter(({ name }) => !search || name.toLowerCase().includes(search));
  const states = search ? matches : matches.slice(0, 6);

  function continueToDetails() {
    if (!selected) return;
    void stopFolk();
    router.push({ pathname: "/trip-preferences", params: month ? { month } : {} });
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PressableScale
          style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")}
        >
          <ArrowLeft size={17} color="#18234B" />
          <Text style={styles.label}>Back</Text>
        </PressableScale>
        <PlannerBanner

          title="Choose where to go"
          detail="Select a state or territory. You can narrow it to a city on the next screen."
        />
        <PressableScale style={{alignSelf:"flex-start",paddingHorizontal:18,justifyContent:"center",backgroundColor:"#12665B",borderRadius:12,minHeight:48}} onPress={()=>router.push("/plan-with-aarohi" as never)}>
          <Text style={{color:"#FFFDF7",fontFamily:"PlusJakartaSans_700Bold",fontSize:16}}>Plan with Aarohi →</Text>
        </PressableScale>
        <View style={styles.panels}>
          <View style={styles.directory}>
            <Text accessibilityRole="header" style={styles.section}>Find a destination</Text>
            <View style={styles.search}>
              <Search size={19} color="#18234B" />
              <TextInput
                style={styles.input}
                value={query}
                onChangeText={setQuery}
                accessibilityLabel="Search for a state or territory"
                placeholder="Search states and territories"
                placeholderTextColor="#565870"
                autoCorrect={false}
              />
            </View>
            <View style={styles.chips}>
              {states.map(({ name }) => (
                <PressableScale
                  key={name}
                  style={[styles.chip, selected === name && styles.selectedChip]}
                  accessibilityState={{ selected: selected === name }}
                  onPress={() => handleSelect(name)}
                >
                  <Text style={styles.label}>{name}</Text>
                </PressableScale>
              ))}
              {states.length === 0 && <Text style={styles.label}>No matching destinations.</Text>}
            </View>
          </View>
          <View style={styles.map}>
            <Text accessibilityRole="header" style={styles.mapTitle}>Pick from the map</Text>
            <IndiaMap selected={selected} onSelect={handleSelect} />
          </View>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.selection}>
          <Text accessibilityLiveRegion="polite" style={styles.selectedName}>{selected ?? "Select a destination to continue"}</Text>
          {selected && hasTrack && (
            <PressableScale accessibilityLabel={isPlaying ? "Pause folk tune" : "Play folk tune"} style={styles.audio} onPress={togglePlay}>
              {isPlaying ? <Pause size={17} color="#18234B" /> : <Play size={17} color="#18234B" />}
              <Text style={styles.label}>{isPlaying ? "Pause folk tune" : "Play folk tune"}</Text>
            </PressableScale>
          )}
        </View>
        <PressableScale style={[styles.next, !selected && styles.disabled]} disabled={!selected} onPress={continueToDetails}>
          <Text style={styles.label}>Set trip details</Text>
          <ArrowRight size={18} color="#18234B" />
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFF3DC" },
  content: { width: "100%", maxWidth: 1020, alignSelf: "center", padding: 16, gap: 14, paddingTop: 6 },
  back: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 },
  panels: { flexDirection: "row", flexWrap: "wrap", gap: 14, alignItems: "flex-start" },
  directory: { flexGrow: 1, flexBasis: 300, padding: 16, borderWidth: 1.5, borderColor: "#18234B", borderRadius: 18, backgroundColor: "#F6AE9A", gap: 12 },
  section: { fontSize: 22, color: "#18234B", fontWeight: "800" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#18234B", borderRadius: 10, backgroundColor: "#FFF8EA", paddingHorizontal: 11 },
  input: { flex: 1, minWidth: 0, minHeight: 46, color: "#18234B", fontSize: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { justifyContent: "center", minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: "#18234B", borderRadius: 10, backgroundColor: "#FFF3DC" },
  selectedChip: { backgroundColor: "#FFC84D", borderWidth: 2 },
  label: { flexShrink: 1, color: "#18234B", fontSize: 14, fontWeight: "800" },
  map: { flexGrow: 1, flexBasis: 440, alignItems: "center", backgroundColor: "#18234B", borderRadius: 18, paddingVertical: 14 },
  mapTitle: { color: "#FFF3DC", fontSize: 20, fontWeight: "800", marginBottom: 6 },
  footer: { width: "100%", maxWidth: 1020, alignSelf: "center", flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, borderTopWidth: 1, borderColor: "#CBB995", paddingHorizontal: 16, paddingVertical: 10 },
  selection: { flex: 1, minWidth: 120 },
  selectedName: { color: "#18234B", fontSize: 15, fontWeight: "800" },
  audio: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 },
  next: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 10, backgroundColor: "#FFC84D" },
  disabled: { backgroundColor: "#E1D5BC" },
});
