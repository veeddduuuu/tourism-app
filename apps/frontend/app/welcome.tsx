import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useTour } from "../components/tour/TourProvider";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../components/common/Button";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { MascotAvatar } from "../components/guide/MascotAvatar";
import BackdropVideo from "../components/welcome/BackdropVideo";
import IntroPager, { resumeSlide } from "../components/welcome/IntroPager";
import { GUIDE as G } from "../constants/colors";
import { typeStyles } from "../constants/typography";
import { getPref, PREF_KEYS, setPref } from "../lib/prefs";
import { useAppAuth } from "../providers/authContext";
import { useSuvidha } from "../stores/suvidhaStore";

const video = require("../assets/videos/india.mp4");

function Film() {
  const player = useVideoPlayer(Platform.OS === "web" ? null : video, p => {
    p.muted = true;
    p.loop = true;
    if (Platform.OS !== "web") p.play();
  });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sub = player.addListener("statusChange", ({ status }) => setFailed(status === "error"));
    return () => sub.remove();
  }, [player]);
  return failed ? null : <BackdropVideo source={video} player={player} />;
}

export default function Welcome() {
  const { t, direction } = useAppLanguage();
  const { replay, finish } = useLocalSearchParams<{ replay?: string; finish?: string }>();
  const { enabled, isSignedIn } = useAppAuth();
  const { store } = useTour();
  const focused = useIsFocused();
  const reduced = useReducedMotion();
  const prefs = useSuvidha();
  const [index, setIndex] = useState<number>();
  const leaving = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const complete = useCallback(async (tour = false) => {
    if (leaving.current) return;
    leaving.current = true;
    if (!replay) {
      if (tour) store.start("search", true);
      router.replace({ pathname: "/privacy", params: { setup: "1" } });
      return;
    }
    if (tour) store.start("search", true);
    if (tour && replay) router.dismissTo("/(tabs)");
    else if (replay && router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, [replay, store]);

  useEffect(() => {
    if (finish === "1") { void complete(); return; }
    if (replay) { setIndex(0); return; }
    void getPref(PREF_KEYS.introSlide).then(value => setIndex(resumeSlide(value)));
  }, [finish, replay, complete]);

  const move = useCallback((next: number) => {
    setIndex(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (!replay) void setPref(PREF_KEYS.introSlide, next < 0 ? null : String(next));
  }, [replay]);

  useFocusEffect(useCallback(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (index === undefined || index < 0) return false;
      move(index - 1);
      return true;
    });
    return () => back.remove();
  }, [index, move]));

  return (
    <SafeAreaView style={[s.screen, { direction }]}>
      {focused && <StatusBar style="dark" />}
      <ScrollView ref={scroll} contentContainerStyle={s.page}>
        <View style={s.row}>
          <Image source={require("../assets/images/aaroh-mark-small.png")} style={s.mark} />
          <Text style={s.brand}>Aaroh</Text>
          <PressableScale style={s.link} onPress={() => complete()}><Text style={s.action}>{t("skip")}</Text></PressableScale>
        </View>
        {index === undefined ? null : index >= 0 ? (
          <IntroPager index={index} move={move} finish={() => complete()} tour={() => complete(true)} />
        ) : <>
          <View style={s.hero}>
            <Image source={require("../assets/images/aaroh-travel-poster.jpg")} style={StyleSheet.absoluteFill} />
            {focused && !reduced && !prefs.reducedMotion && <Film />}
          </View>
          <View style={s.row}>
            <MascotAvatar expression="encouraging" size={56} accessibilityLabel={t("guideAlt")} />
            <Text style={s.line} accessibilityRole="header">{t("welcomeTitle")}</Text>
          </View>
          <View style={{ gap: 12 }}>
            <Button title={t("getStarted")} onPress={() => move(0)} />
            <Button title={t("continueGuest")} variant="secondary" onPress={() => complete()} />
            {!isSignedIn && enabled && <Button title={t("signIn")} variant="secondary"
              onPress={() => router.push({ pathname: "/login", params: { next: "/welcome?finish=1" } })} />}
            {!enabled && <Text style={s.note}>{t("signInUnavailable")}</Text>}
            <PressableScale style={s.link} onPress={() => router.push("/feature/suvidha")}>
              <Text style={s.action}>{t("accessibilitySettings")}</Text>
            </PressableScale>
          </View>
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  page: { flexGrow: 1, width: "100%", maxWidth: 560, alignSelf: "center", padding: 16, gap: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  mark: { width: 40, height: 40, borderRadius: 10 },
  brand: { ...typeStyles.headline, flex: 1, color: G.text },
  hero: { width: "100%", aspectRatio: 1.6, borderRadius: 20, overflow: "hidden", backgroundColor: G.subtle },
  line: { ...typeStyles.section, flex: 1, color: G.text },
  action: { ...typeStyles.action, color: G.action, textAlign: "center" },
  note: { ...typeStyles.secondary, color: G.secondary },
  link: { justifyContent: "center", alignItems: "center" },
});
