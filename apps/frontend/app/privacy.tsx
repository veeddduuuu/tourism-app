import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Switch, View } from "react-native";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { DEVICE_ACCESS, storeDeviceAccess } from "../lib/deviceAccess";
import { getPref, PREF_KEYS, setPref } from "../lib/prefs";
import { useTripTracking } from "../providers/TripTrackingProvider";

export default function PrivacyScreen() {
  const { t, direction } = useAppLanguage();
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

  return <JourneyScreen light direction={direction} title={t("privacyTitle")} parent={setup ? "/welcome" : "/profile"}>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>{t("location")}</Text>
        <Switch accessibilityLabel={t("location")} value={location} disabled={!ready || saving} onValueChange={setLocation} />
      </View>
      <Text style={s.secondary}>{t("locationExplain")}</Text>
    </View>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>{t("photoUploads")}</Text>
        <Switch accessibilityLabel={t("photoUploads")} value={photos} disabled={!ready || saving} onValueChange={setPhotos} />
      </View>
      <Text style={s.secondary}>{t("photoExplain")}</Text>
    </View>
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.heading}>{t("voiceTranslation")}</Text>
        <Switch accessibilityLabel={t("voiceTranslation")} value={voice} disabled={!ready || saving} onValueChange={setVoice} />
      </View>
      <Text style={s.secondary}>{t("voiceExplain")}</Text>
    </View>
    <Action variant="primary" title={setup ? t("continue") : t("savePreferences")} loading={saving} disabled={!ready}
      onPress={() => void save(location, photos, voice)} />
    {setup && <Action title={t("setUpLater")} disabled={saving} onPress={() => void save(false, false, false)} />}
    {!setup && <Action title={t("appDiagnostics")} onPress={() => router.push("/diagnostics")} />}
  </JourneyScreen>;
}
