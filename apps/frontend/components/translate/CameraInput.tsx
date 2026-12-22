import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useCallback, useRef, useState } from "react";
import { Platform, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { Camera } from "lucide-react-native";

import { Action, guideStyles } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { photoUploadAllowed } from "../../lib/deviceAccess";
import { discardPhotoFile, prepareMonumentPhoto } from "../../lib/monumentPhoto";
import { readTranslationPhoto } from "../../services/endpoints/translation";

export default function CameraInput({ source, limit, onText }: {
  source: string;
  limit: number;
  onText: (text: string) => void;
}) {
  const { t } = useAppLanguage();
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [readText, setReadText] = useState("");
  const [needsConsent, setNeedsConsent] = useState(false);

  useFocusEffect(useCallback(() => () => {
    request.current?.abort();
    request.current = null;
    setBusy(false);
  }, []));

  async function pick(camera: boolean) {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(true);
    setNotice(undefined);
    setReadText("");
    setNeedsConsent(false);

    try {
      if (!await photoUploadAllowed()) {
        if (!signal.aborted) setNeedsConsent(true);
        return;
      }
      if (signal.aborted) return;
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (signal.aborted) return;
        if (!permission.granted) {
          setNotice(t("photoPermissionOff"));
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], exif: false };
      const picked = camera
        ? await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.back })
        : await ImagePicker.launchImageLibraryAsync(options);
      const asset = picked.assets?.[0];
      if (!asset) return;
      if (signal.aborted) {
        discardPhotoFile(asset.uri);
        return;
      }
      const image = await prepareMonumentPhoto(asset);
      if (signal.aborted) return;
      const text = await readTranslationPhoto(image, source, signal);
      if (signal.aborted) return;
      if (!text) setNotice(t("photoNothingRead"));
      else if (text.length > limit) setNotice(t("photoTooLong"));
      else setReadText(text);
    } catch {
      if (!signal.aborted) setNotice(t("photoReadFailed"));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  return <View style={guideStyles.group}>
    {source === "auto" ? <Text style={guideStyles.secondary}>{t("photoChooseLanguage")}</Text> : <>
      {Platform.OS !== "web" && <Action title={t("takePhoto")} icon={<Camera size={18} />} disabled={busy} onPress={() => void pick(true)} />}
      <Action title={t("choosePhoto")} disabled={busy} onPress={() => void pick(false)} />
    </>}
    {busy && <Text accessibilityLiveRegion="polite">{t("photoReading")}</Text>}
    {notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
    {needsConsent && <>
      <Text>{t("photoEnableConsent")}</Text>
      <Action title={t("privacyTitle")} onPress={() => router.push("/privacy")} />
    </>}
    {!!readText && <>
      <Text selectable>{readText}</Text>
      <Action title={t("usePhotoText")} onPress={() => { onText(readText); setReadText(""); }} />
    </>}
  </View>;
}
