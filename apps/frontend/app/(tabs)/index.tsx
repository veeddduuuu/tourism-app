import Text from "@/components/common/ReadableText";
import React from "react";
import { Image } from "expo-image";
import { useIsFocused } from "@react-navigation/native";
import { router } from "expo-router";
import { ArrowRight, Compass, MessageCircle, Luggage, UserRound } from "lucide-react-native";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import PressableScale from "../../components/common/PressableScale";
import { FONT_FAMILY } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppAuth } from "../../providers/authContext";
import { getTripHistory } from "../../services/endpoints/trip";
import { useAppStore } from "../../stores/appStore";

const POSTER = require("../../assets/images/aaroh-travel-poster.jpg");
const INK = "#18234B";

export default function HomeScreen() {
  const { userId } = useAppAuth();
  return <HomeContent key={userId ?? "guest"} />;
}

function HomeContent() {
  const { width } = useWindowDimensions();
  const { isSignedIn } = useAppAuth();
  const isFocused = useIsFocused();
  const activePlan = useAppStore((state) => state.activePlan);
  const tripPrefs = useAppStore((state) => state.tripPrefs);
  const setSavedPlan = useAppStore((state) => state.setSavedPlan);
  const localPlan = activePlan?.saved_trip_id ? null : activePlan;
  const draft = !activePlan ? tripPrefs : null;
  const { data } = useApiQuery(
    (signal) => isSignedIn && isFocused && !localPlan && !draft
      ? getTripHistory(1, 5, signal)
      : Promise.resolve(null),
    [isSignedIn, isFocused, localPlan, draft],
  );
  const savedTrip = isSignedIn ? data?.data.find((trip) => trip.generatedItinerary) : undefined;
  const destination = localPlan?.destination ?? draft?.destination ?? savedTrip?.generatedItinerary?.destination;
  const action = localPlan || savedTrip ? "Open trip" : draft ? "Continue planning" : "Plan a trip";

  function openNextStep() {
    if (localPlan) {
      setSavedPlan(localPlan);
      router.push("/itinerary");
    } else if (savedTrip) {
      router.push({ pathname: "/itinerary", params: { id: savedTrip.id } });
    } else if (draft) {
      router.push({ pathname: "/trip-preferences", params: { resume: "1" } });
    } else {
      router.push("/state-selector");
    }
  }

  const wide = width >= 850;
  const intro = localPlan || savedTrip
    ? "Open your day-by-day itinerary for stops, packing, and travel tools."
    : draft
      ? "Pick up where you left off and turn your trip details into a day-by-day itinerary."
      : "Pick a destination and your dates. Aaroh builds a day-by-day itinerary with places to visit and an estimated budget.";

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image source={require("../../assets/images/aaroh-mark-small.png")} style={styles.mark} />
            <Text style={styles.wordmark}>Aaroh</Text>
          </View>
          <PressableScale
            accessibilityLabel="Open profile"
            style={styles.avatar}
            onPress={() => router.navigate("/(tabs)/profile")}
          >
            <UserRound size={21} color={INK} />
          </PressableScale>
        </View>

        <View style={[styles.hero, wide && styles.heroWide]}>
          <View style={[styles.heroCopy, wide && styles.heroCopyWide]}>
            <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>
              {destination ?? "Plan your trip to India"}
            </Text>
            <Text style={styles.summary}>{intro}</Text>
            <PressableScale style={styles.primary} onPress={openNextStep}>
              <Text style={styles.primaryText}>{action}</Text>
              <ArrowRight color={INK} size={21} />
            </PressableScale>
          </View>
          <Image
            source={POSTER}
            style={[styles.poster, wide && styles.posterWide]}
            contentFit="cover"
            accessible
            accessibilityLabel="Illustrated travel poster of Hawa Mahal, with a train passing through a garden"
          />
        </View>

        <View style={[styles.links, wide && styles.linksWide]}>
          <PressableScale accessibilityRole="button" accessibilityLabel="Ask Bharat about Rajasthan traditions in English"
            style={[styles.link, wide && styles.linkWide, { backgroundColor: "#FFC84D" }]}
            onPress={() => router.push("/ask-bharat")}>
            <View style={styles.linkIcon}><MessageCircle size={23} color={INK} /></View>
            <View style={styles.linkCopy}>
              <Text style={styles.linkTitle}>Ask Bharat</Text>
              <Text style={styles.linkBody}>Ask about Teej or Kalbelia in English.</Text>
            </View>
            <ArrowRight color={INK} size={20} />
          </PressableScale>
          <PressableScale
            style={[styles.destinationLink, styles.link, wide && styles.linkWide]}
            onPress={() => router.navigate("/(tabs)/explore")}
          >
            <View style={styles.linkIcon}><Compass size={23} color={INK} /></View>
            <View style={styles.linkCopy}>
              <Text style={styles.linkTitle}>Explore destinations</Text>
              <Text style={styles.linkBody}>Find places, local food, and festivals before you pick where to go.</Text>
            </View>
            <ArrowRight color={INK} size={20} />
          </PressableScale>

          <PressableScale
            style={[styles.tripsLink, styles.link, wide && styles.linkWide]}
            onPress={() => router.navigate("/(tabs)/my-trips" as never)}
          >
            <View style={styles.linkIcon}><Luggage size={23} color={INK} /></View>
            <View style={styles.linkCopy}>
              <Text style={styles.linkTitle}>My Trips</Text>
              <Text style={styles.linkBody}>Get back to a draft or open a saved itinerary.</Text>
            </View>
            <ArrowRight color={INK} size={20} />
          </PressableScale>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFF3DC" },
  page: { width: "100%", maxWidth: 1320, alignSelf: "center", paddingHorizontal: 16, paddingBottom: 26 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 6, paddingVertical: 10 },
  wordmark: { fontFamily: FONT_FAMILY.display, fontSize: 33, color: INK },
  brand: { flexDirection: "row", alignItems: "center", gap: 9 },
  mark: { width: 41, height: 41, borderRadius: 10 },
  avatar: { width: 46, height: 46, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: INK, borderRadius: 23, backgroundColor: "#FFE4AC" },
  hero: { backgroundColor: INK, borderWidth: 3, borderColor: INK, borderRadius: 24, overflow: "hidden", boxShadow: "0 8px 0 #DFBB78" },
  heroWide: { flexDirection: "row", alignItems: "stretch", minHeight: 420 },
  heroCopy: { alignItems: "flex-start", padding: 22, gap: 14 },
  heroCopyWide: { flex: 4, justifyContent: "center", padding: 40, gap: 20 },
  title: { color: "#FFF5DE", fontFamily: FONT_FAMILY.displayBold, fontSize: 39 },
  titleWide: { fontSize: 58 },
  summary: { color: "#F8E9D4", fontFamily: FONT_FAMILY.sans, fontSize: 15, lineHeight: 22, maxWidth: 375 },
  primary: { minHeight: 52, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: "#FFC84D", borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 15 },
  primaryText: { flexShrink: 1, color: INK, fontFamily: FONT_FAMILY.sansExtraBold, fontSize: 16 },
  poster: { width: "100%", aspectRatio: 1.77, backgroundColor: "#223C69" },
  posterWide: { flex: 7, width: undefined, aspectRatio: undefined },
  links: { gap: 12, marginTop: 19 },
  linksWide: { flexDirection: "row", gap: 14, marginTop: 14 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, minHeight: 88, borderWidth: 1.5, borderColor: INK, borderRadius: 14 },
  linkWide: { flex: 1, padding: 20 },
  destinationLink: { backgroundColor: "#F6AE9A" },
  tripsLink: { backgroundColor: "#B9DDD1" },
  linkIcon: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: INK, alignItems: "center", justifyContent: "center", backgroundColor: "#FFF4DA" },
  linkCopy: { flex: 1, gap: 3 },
  linkTitle: { color: INK, fontFamily: FONT_FAMILY.sansExtraBold, fontSize: 17 },
  linkBody: { color: INK, fontFamily: FONT_FAMILY.sans, fontSize: 13, lineHeight: 18 },
});
