import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Switch, View } from "react-native";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { DEVICE_ACCESS, storeDeviceAccess } from "../lib/deviceAccess";
import { getPref, PREF_KEYS, setPref } from "../lib/prefs";
import { useTripTracking } from "../providers/TripTrackingProvider";

export default function PrivacyScreen() {
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const [location, setLocation] = useState(false);
  const [voice, setVoice] = useState(false);
  const [photos, setPhotos] = useState(false);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const { end } = useTripTracking();

  useEffect(() => {
    let active = true;
    void Promise.all([getPref(DEVICE_ACCESS.location), getPref(DEVICE_ACCESS.photoUpload), getPref(DEVICE_ACCESS.voiceUpload)]).then(([loc, media, mic]) => {
      if (!active) return;
      setLocation(loc === "on");
      setVoice(mic === "on");
      setPhotos(media === "on");
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  async function save(useLocation: boolean, upload: boolean, useVoice: boolean) {
    setSaving(true);
    await storeDeviceAccess(useLocation, upload, useVoice);
    if (!useLocation) end();
    if (setup) {
      await setPref(PREF_KEYS.onboardingDone, "1");
      await setPref(PREF_KEYS.introSlide, null);
      router.replace("/(tabs)");
    } else if (router.canGoBack()) router.back();
    else router.replace("/profile");
  }

  return <JourneyScreen light title="Privacy & permissions" parent={setup ? "/welcome" : "/profile"}>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>Location</Text>
        <Switch accessibilityLabel="Location" value={location} disabled={!ready || saving} onValueChange={setLocation} />
      </View>
      <Text style={s.secondary}>Use your location for nearby results, check-ins, and live trip tracking. Nearby searches and check-ins send your location to Aaroh when used.</Text>
    </View>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>Photo uploads</Text>
        <Switch accessibilityLabel="Photo uploads" value={photos} disabled={!ready || saving} onValueChange={setPhotos} />
      </View>
      <Text style={s.secondary}>When you choose to upload for monument scanning or try-on, Aaroh shares the selected image with its OpenRouter image provider. You can change these choices anytime.</Text>
    </View>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>Voice translation</Text>
        <Switch accessibilityLabel="Voice translation" value={voice} disabled={!ready || saving} onValueChange={setVoice} />
      </View>
      <Text style={s.secondary}>Send recordings you make in Translate to Aaroh’s transcription service.</Text>
    </View>
    <Action variant="primary" title={setup ? "Continue" : "Save preferences"} loading={saving} disabled={!ready}
      onPress={() => void save(location, photos, voice)} />
    {setup && <Action title="Set up later" disabled={saving} onPress={() => void save(false, false, false)} />}
    {!setup && <Action title="App diagnostics" onPress={() => router.push("/diagnostics")} />}
  </JourneyScreen>;
}
