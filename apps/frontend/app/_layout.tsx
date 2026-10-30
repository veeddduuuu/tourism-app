import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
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

import { AppAuthProvider } from "../providers/AuthProvider";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    NotoSerifDevanagari_700Bold,
    NotoSerifDevanagari_800ExtraBold,
    NotoSans_400Regular,
    NotoSans_500Medium,
    NotoSans_500Medium_Italic,
    NotoSans_600SemiBold,
    NotoSans_700Bold,
    NotoSans_800ExtraBold,
  });

  if (!fontsLoaded) return null;

  return (
    <AppAuthProvider>
      <Stack
        initialRouteName="index"
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sso-callback" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="guide-selector" />
        <Stack.Screen name="state-selector" />
        <Stack.Screen name="trip-preferences" />
        <Stack.Screen name="itinerary" />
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
        <Stack.Screen name="listings" />
        <Stack.Screen name="place-view" />
        <Stack.Screen name="(tabs)" />
      </Stack>

      <StatusBar style="light" />
    </AppAuthProvider>
  );
}