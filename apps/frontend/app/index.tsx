import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { GUIDE } from "../constants/colors";
import { getPref, PREF_KEYS } from "../lib/prefs";

export default function Index() {
  const [done, setDone] = useState<boolean>();
  useEffect(() => {
    let live = true;
    void getPref(PREF_KEYS.onboardingDone).then(value => {
      if (live) setDone(value === "1" || value === "true");
    });
    return () => { live = false; };
  }, []);
  if (done === undefined) return (
    <View style={{ flex: 1, backgroundColor: GUIDE.canvas, justifyContent: "center" }}>
      <ActivityIndicator accessibilityLabel="Opening Aaroh" color={GUIDE.action} />
    </View>
  );
  return <Redirect href={done ? "/(tabs)" : "/welcome"} />;
}
