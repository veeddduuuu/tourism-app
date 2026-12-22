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
          setNotice("Camera access is off. You can still choose a photo.");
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
      if (!text) setNotice("No readable text found. Try a closer, well-lit photo.");
      else if (text.length > limit) setNotice("There’s too much text in this photo. Try a smaller section.");
      else setReadText(text);
    } catch {
      if (!signal.aborted) setNotice("Couldn’t read this photo. Try another image with clear printed text.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  return <View style={guideStyles.group}>
    {source === "auto" ? <Text style={guideStyles.secondary}>Choose the language printed in the photo first.</Text> : <>
      {Platform.OS !== "web" && <Action title="Take photo" icon={<Camera size={18} />} disabled={busy} onPress={() => void pick(true)} />}
      <Action title="Choose photo" disabled={busy} onPress={() => void pick(false)} />
    </>}
    {busy && <Text accessibilityLiveRegion="polite">Reading text from photo…</Text>}
    {notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
    {needsConsent && <>
      <Text>Enable photo uploads in Privacy & permissions to read text from a photo.</Text>
      <Action title="Privacy & permissions" onPress={() => router.push("/privacy")} />
    </>}
    {!!readText && <>
      <Text selectable>{readText}</Text>
      <Action title="Use this text" onPress={() => { onText(readText); setReadText(""); }} />
    </>}
  </View>;
}
