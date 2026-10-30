import { useEffect, useState } from "react";
import { Redirect } from "expo-router";

import { getPref, PREF_KEYS } from "../lib/prefs";

/** First launch → welcome/onboarding; returning launches go straight Home. */
export default function Index() {
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    getPref(PREF_KEYS.onboardingDone).then((v) => setOnboarded(v === "1"));
  }, []);

  if (onboarded === null) return null;
  return <Redirect href={onboarded ? "/(tabs)" : "/welcome"} />;
}
