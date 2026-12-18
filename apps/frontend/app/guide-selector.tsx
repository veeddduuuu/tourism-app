import { View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import JourneyScreen, { Action } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { utilityStyles as s } from "../components/common/utilityStyles";
import { MascotAvatar } from "../components/guide/MascotAvatar";
import { useAppStore } from "../stores/appStore";
import { AAROHI_GUIDE_PROFILE as guide } from "../constants/guides";

export default function GuideSelectorScreen() {
  const setGuide = useAppStore((s) => s.setGuide);
  function choose() {
    void Haptics.selectionAsync().catch(() => {});
    setGuide(guide);
    router.replace("/state-selector");
  }
  return (
    <JourneyScreen light title="Meet Aarohi" intro="Your AI travel guide for India">
      <View style={[s.panel, { alignItems: "center", gap: 20 }]}>
        <MascotAvatar expression="waving" size={154} showRing ringColor={guide.color} />
        <Text style={s.heading}>Namaste! Where shall we go?</Text>
        <Text style={s.muted}>Choose a state and I’ll help you find places to visit and plan your days.</Text>
        <Action title="Continue with Aarohi" variant="primary" onPress={choose} />
      </View>
    </JourneyScreen>
  );
}
