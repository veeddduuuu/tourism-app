import { useAppLanguage } from "../providers/AppLanguageProvider";
import { photoUploadAllowed } from "../lib/deviceAccess";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, StyleSheet, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Camera, ImagePlus } from "lucide-react-native";

import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { cityMatches } from "../components/discovery/DiscoveryCity";
import { RegionFilter } from "../components/discovery/Regions";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import { discardPhotoFile, prepareMonumentPhoto } from "../lib/monumentPhoto";
import { scanMonument, type MonumentResult } from "../services/endpoints/monument";
import { getCities } from "../services/endpoints/places";
import { ApiError } from "../services/http";

type Notice = { text: string; settings?: boolean };

function CityOptions({ choose }: { choose: (city: string) => void }) {
  const { t } = useAppLanguage();
  const directory = useApiQuery(getScannerCities);
  const [query, setQuery] = useState("");
  const matches = cityMatches(directory.data, query.trim());
  return <View style={s.group}>
    <RegionFilter label={t("screenFindTheCityInYourPhoto")} value={query} change={setQuery}
      hint={t("screenChooseTheCityWhereTheMonumentIs")} />
    <QueryFeedback loading={directory.loading} error={directory.error} retry={directory.refetch}
      empty={!matches.length ? t("screenNoCatalogCitiesMatch") : undefined} />
    {matches.slice(0, 6).map(city => <Action key={city.id}
      title={[city.name, city.stateName].filter(Boolean).join(", ")} onPress={() => choose(city.name)} />)}
    {matches.length > 6 && <Text style={s.secondary}>{t("screenTypeACityNameToNarrowThe")}</Text>}
  </View>;
}

function getScannerCities(signal: AbortSignal) {
  return getCities(undefined, signal);
}

export default function ScannerScreen() {
  const { t } = useAppLanguage();
  const { city: initialCity, date } = useLocalSearchParams<{ city?: string; date?: string }>();
  const [city, setCity] = useState(() =>
    typeof initialCity === "string" && initialCity.trim().length <= 80 ? initialCity.trim() : "");
  const [choosingCity, setChoosingCity] = useState(!city);
  const [jpeg, setJpeg] = useState<string | null>(null);
  const [result, setResult] = useState<MonumentResult | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<"photo" | "scan" | null>(null);
  const operation = useRef<AbortController | null>(null);

  const clear = useCallback(() => {
    operation.current?.abort();
    operation.current = null;
    setJpeg(null);
    setResult(null);
    setNotice(null);
    setBusy(null);
  }, []);
  useFocusEffect(useCallback(() => clear, [clear]));

  const loadPhoto = useCallback(async (asset: ImagePicker.ImagePickerAsset, signal: AbortSignal) => {
    if (signal.aborted) {
      discardPhotoFile(asset.uri);
      return;
    }
    setBusy("photo");
    try {
      const photo = await prepareMonumentPhoto(asset);
      if (!signal.aborted) {
        setJpeg(photo);
        setResult(null);
      }
    } catch {
      if (!signal.aborted) setNotice({ text: "This photo couldn’t be opened. Try another photo." });
    } finally {
      if (!signal.aborted) setBusy(null);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const controller = new AbortController();
    operation.current = controller;
    void ImagePicker.getPendingResultAsync().then(pending => {
      if (pending && "assets" in pending && pending.assets?.[0]) return loadPhoto(pending.assets[0], controller.signal);
      if (pending && "code" in pending && !controller.signal.aborted) {
        setNotice({ text: "The photo couldn’t be restored. Choose a photo to continue." });
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [loadPhoto]);

  async function pickPhoto(camera: boolean) {
    operation.current?.abort();
    const { signal } = operation.current = new AbortController();
    setNotice(null);
    // Keep the controls available on browsers that never report picker cancellation.
    if (Platform.OS !== "web") setBusy("photo");
    try {
      if (camera && Platform.OS !== "web") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (signal.aborted) return;
        if (!permission.granted) {
          setNotice({ text: "Camera access is off. You can still choose a photo.", settings: !permission.canAskAgain });
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], exif: false };
      const picked = camera
        ? await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.back })
        : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.assets?.[0]) await loadPhoto(picked.assets[0], signal);
    } catch {
      if (!signal.aborted) setNotice({ text: "Couldn’t open the photo picker. Try choosing another photo." });
    } finally {
      if (!signal.aborted) setBusy(null);
    }
  }

  async function submit() {
    if (!city || !jpeg || busy) return;
    operation.current?.abort();
    const { signal } = operation.current = new AbortController();
    setResult(null);
    setNotice(null);
    setBusy("scan");
    try {
      if (!await photoUploadAllowed()) {
        if (!signal.aborted) setNotice({ text: "Enable photo uploads in Privacy & permissions to scan." });
        return;
      }
      if (signal.aborted) return;
      const response = await scanMonument(city, jpeg, signal);
      if (!signal.aborted) setResult(response);
    } catch (error) {
      if (signal.aborted) return;
      const unavailable = error instanceof ApiError && error.status === 503;
      const limited = error instanceof ApiError && error.status === 429;
      setNotice({ text: unavailable ? "Photo recognition is unavailable right now. You can search by name."
        : limited ? "Too many scans. Wait a moment before trying again."
        : "The scan couldn’t finish. Try again or search by name." });
    } finally {
      if (!signal.aborted) setBusy(null);
    }
  }

  function chooseCity(next: string) {
    setCity(next);
    setChoosingCity(false);
    setResult(null);
    setNotice(null);
  }

  return <JourneyScreen light title={t("screenMonumentScanner")} parent="/search">
    <Text style={s.body}>{t("screenFindAMonumentInTheAarohCatalog")}</Text>
    <View style={[s.group, styles.panel]}>
      <Text accessibilityRole="header" style={s.heading}>{city ? `Scan in ${city}` : t("screenChooseACity")}</Text>
      {city && <Action title={choosingCity ? t("screenKeepThisCity") : t("screenChangeCity")} disabled={!!busy}
        onPress={() => setChoosingCity(!choosingCity)} />}
      {choosingCity && <CityOptions choose={chooseCity} />}
      {city && !choosingCity && <>
        <View style={s.group}>
          <Action title={t("takePhoto")} icon={<Camera color={G.action} size={20} />} disabled={!!busy}
            onPress={() => void pickPhoto(true)} />
          <Action title={t("choosePhoto")} icon={<ImagePlus color={G.action} size={20} />} disabled={!!busy}
            onPress={() => void pickPhoto(false)} />
        </View>
        {jpeg && <>
          <Image accessibilityLabel={t("screenSelectedMonumentPhoto")} source={{ uri: "data:image/jpeg;base64," + jpeg }}
            resizeMode="contain" style={styles.preview} />
          <View style={s.row}>
            <Action title={t("screenUploadScan")} variant="primary" disabled={!!busy} onPress={() => void submit()} />
            <Action title={t("screenRemovePhoto")} onPress={clear} />
          </View>
        </>}
      </>}
      {busy && <Text role="status" accessibilityLiveRegion="polite" style={s.body}>
        {busy === "photo" ? t("screenPreparingPhoto") : t("screenLookingForACatalogMatch")}
      </Text>}
      {notice && <Text accessibilityRole="alert" style={s.body}>{notice.text}</Text>}
      {notice?.text.startsWith("Enable photo uploads") && <Action title={t("screenPrivacyPreferences")} onPress={() => router.push("/privacy")} />}
      {notice?.settings && <Action title={t("screenOpenCameraSettings")} onPress={() => {
        void Linking.openSettings().catch(() => setNotice({ text: "Open device settings to allow camera access." }));
      }} />}
    </View>
    {result?.status === "unknown" && <Text role="status" accessibilityLiveRegion="polite" style={s.body}>
      No confident catalog match in {city}. Try a clearer photo, check the city, or search by name.
    </Text>}
    {result?.status === "confirm" && <View style={s.group} accessibilityLiveRegion="polite">
      <Text accessibilityRole="header" style={s.heading}>{t("screenPossibleMatches")}</Text>
      <Text style={s.body}>{t("screenChooseTheMonumentInYourPhotoTo")}</Text>
      {result.items.map(match => <View key={match.id} style={[s.group, styles.panel]}>
        <Text accessibilityRole="header" style={s.heading}>{match.name}</Text>
        {!!match.brief && <Text style={s.body}>{match.brief}</Text>}
        <Action title={`Open ${match.name}`} onPress={() => router.push({
          pathname: "/place-hub", params: { id: match.id, date },
        })} />
      </View>)}
    </View>}
    <Action title={t("screenSearchByName")} onPress={() => router.push("/search")} />
  </JourneyScreen>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: G.surface, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: G.line },
  preview: { width: "100%", height: 240, backgroundColor: G.subtle, borderRadius: 12 },
});
