import { TourProvider, TourBackHandler } from "../components/tour/TourProvider";
import { TourReturn } from "../components/tour/Guidance";
import { GUIDE } from "../constants/colors";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { Stack } from "expo-router";
import Head from "expo-router/head";
import { StatusBar } from "expo-status-bar";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { useFonts } from "expo-font";
import {
  NotoSerifDevanagari_700Bold,
  NotoSerifDevanagari_800ExtraBold,
} from "@expo-google-fonts/noto-serif-devanagari";
import {
  NotoSans_400Regular,
  NotoSans_500Medium,
  NotoSans_500Medium_Italic,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
  NotoSans_800ExtraBold,
} from "@expo-google-fonts/noto-sans";

import { AppLanguageProvider } from "../providers/AppLanguageProvider";
import { AppAuthProvider } from "../providers/AuthProvider";
import { TripTrackingProvider } from "../providers/TripTrackingProvider";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    NotoSerifDevanagari_700Bold,
    NotoSerifDevanagari_800ExtraBold,
    NotoSans_400Regular,
    NotoSans_500Medium,
    NotoSans_500Medium_Italic,
    NotoSans_600SemiBold,
    NotoSans_700Bold,
    NotoSans_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) return (
    <View style={{ flex: 1, backgroundColor: GUIDE.canvas, alignItems: "center", justifyContent: "center", gap: 16 }}>
      <StatusBar style="dark" />
      <Image source={require("../assets/images/aaroh-mark-small.png")} style={{ width: 112, height: 112, borderRadius: 22 }} />
      <Text style={{ color: GUIDE.text, fontSize: 27, fontWeight: "700" }}>Aaroh</Text>
      <ActivityIndicator color={GUIDE.action} accessibilityLabel="Loading Aaroh" />
    </View>
  );

  return (
    <AppLanguageProvider>
    <AppAuthProvider>
      <TripTrackingProvider>
      <TourProvider>
      <Head><title>Aaroh · Your India travel guide</title></Head>
      <StatusBar style="light" />
      <Stack
        initialRouteName="index"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: GUIDE.canvas },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="app-language" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sso-callback" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="guide-selector" />
        <Stack.Screen name="state-selector" />
        <Stack.Screen name="trip-preferences" />
        <Stack.Screen name="itinerary" />
        <Stack.Screen name="trip-companion" />
        <Stack.Screen name="trip-chat" />
        <Stack.Screen name="rain-plan" />
        <Stack.Screen name="place-hub" />
        <Stack.Screen name="story" />
        <Stack.Screen name="trips" />
        <Stack.Screen name="destination/[id]" />
        <Stack.Screen name="food/[id]" />
        <Stack.Screen name="history/[id]" />
        <Stack.Screen name="festival/[id]" />
        <Stack.Screen name="passport" />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="videos" />
        <Stack.Screen name="search" />
        <Stack.Screen name="states" />
        <Stack.Screen name="state" />
        <Stack.Screen name="map" />
        <Stack.Screen name="outings" />
        <Stack.Screen name="ask-bharat" />
        <Stack.Screen name="trails/index" />
        <Stack.Screen name="trails/[id]" />
        <Stack.Screen name="weather" />
        <Stack.Screen name="budget" />
        <Stack.Screen name="route-order" />
        <Stack.Screen name="showcase" />
        <Stack.Screen name="credits" />
        <Stack.Screen name="monument-time" />
        <Stack.Screen name="cinema" />
        <Stack.Screen name="wishlist" />
        <Stack.Screen name="offline" />
        <Stack.Screen name="feature/[id]" />
        <Stack.Screen name="listings" />
        <Stack.Screen name="place-view" />
        <Stack.Screen name="scanner" />
        <Stack.Screen name="(tabs)" />
      </Stack>
      <TourReturn />
      <TourBackHandler />
      </TourProvider>
      </TripTrackingProvider>

    </AppAuthProvider>
    </AppLanguageProvider>
  );
}
