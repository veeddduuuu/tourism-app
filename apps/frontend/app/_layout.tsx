import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  PlayfairDisplay_700Bold,
  PlayfairDisplay_800ExtraBold,
  PlayfairDisplay_600SemiBold_Italic,
} from "@expo-google-fonts/playfair-display";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";

import { AppAuthProvider } from "../providers/AuthProvider";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_800ExtraBold,
    PlayfairDisplay_600SemiBold_Italic,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  if (!fontsLoaded) return null;

  return (
    <AppAuthProvider>
      <Stack
        initialRouteName="welcome"
        screenOptions={{
          headerShown: false,
        }}
      >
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
        <Stack.Screen name="(tabs)" />
      </Stack>

      <StatusBar style="light" />
    </AppAuthProvider>
  );
}