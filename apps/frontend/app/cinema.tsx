import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, Linking, View } from "react-native";
import { router } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useReducedMotion } from "react-native-reanimated";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import PressableScale from "../components/common/PressableScale";
import { CURATED_MEDIA as frames } from "../constants/curatedMedia";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import { getEditorialCinema } from "../services/endpoints/editorial";
import { useSuvidha } from "../stores/suvidhaStore";

export default function CinemaScreen() {
  const { t } = useAppLanguage();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [linkFailed, setLinkFailed] = useState<string | null>(null);
  const [width, setWidth] = useState(320);
  const focused = useIsFocused();
  const systemMotion = useReducedMotion();
  const reduced = useSuvidha().reducedMotion || systemMotion;
  const scale = useRef(new Animated.Value(1)).current;
  const cinemaEditorial = useApiQuery((signal) => getEditorialCinema(undefined, signal), []);
  const frame = frames[index];
  const editorial = Array.isArray(cinemaEditorial.data?.items)
    ? cinemaEditorial.data.items.find((item) => item.id === frame.id)
    : undefined;
  const author = editorial?.author ?? frame.author;
  const license = editorial?.license ?? frame.license;
  const altText = editorial?.altText ?? `${frame.place} still photograph`;
  const sourceUrl = editorial?.sourceUrl ?? frame.sourceUrl;
  const licenseUrl = editorial?.licenseUrl;

  useEffect(() => {
    if (!focused || reduced || failed) setPlaying(false);
    if (reduced) scale.setValue(1);
    if (!playing || reduced || !focused || failed) return;
    const motion = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.085, duration: 9500, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 9500, useNativeDriver: true }),
      ]),
      { resetBeforeIteration: false }
    );
    motion.start();
    return () => scale.stopAnimation();
  }, [index, playing, reduced, focused, failed, scale]);

  function show(next: number) {
    if (index === next && !failed) return;
    scale.setValue(1);
    setFailed(false);
    setIndex((next + frames.length) % frames.length);
  }

  return (
    <JourneyScreen
      light
      parent="/history"
      title={t("screenLandmarkPhotographs")}
      intro={t("screenLicensedStillPhotographsWithOptionalGentleZoom")}
    >
      <View style={s.group}>
        <Text style={s.secondary}>
          Still photograph · {index + 1} of {frames.length}
        </Text>
        {failed ? (
          <>
            <Text accessibilityRole="alert" style={s.body}>
              {t("screenThisPhotographCouldnTLoad")}</Text>
            <Action title={t("tryAgain")} onPress={() => show(index)} />
          </>
        ) : (
          <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            style={{ overflow: "hidden", borderRadius: 18, backgroundColor: G.subtle }}
          >
            <Animated.Image
              key={frame.id}
              source={frame.image}
              onError={() => setFailed(true)}
              style={{ width: "100%", height: Math.min(440, width * 0.8), transform: [{ scale }] }}
              accessibilityLabel={altText}
            />
          </View>
        )}
        <Text style={s.heading} accessibilityLiveRegion="polite">
          {frame.place}
        </Text>
        <Text style={s.secondary}>
          {frame.state} · {author} · {license}
        </Text>
        {!!editorial?.altText && <Text style={s.body}>{editorial.altText}</Text>}
        <View style={s.row}>
          <Action
            title={t("screenImageSource")}
            onPress={() => {
              setLinkFailed(null);
              void Linking.openURL(sourceUrl).catch(() => setLinkFailed(sourceUrl));
            }}
          />
          {licenseUrl && (
            <Action
              title={t("screenLicenceTerms")}
              onPress={() => {
                setLinkFailed(null);
                void Linking.openURL(licenseUrl).catch(() => setLinkFailed(licenseUrl));
              }}
            />
          )}
        </View>
        {linkFailed && (
          <Text selectable style={s.secondary}>
            Couldn&apos;t open link: {linkFailed}
          </Text>
        )}
        {reduced ? (
          <Text style={s.body}>{t("screenReducedMotionIsOnChooseAnotherPhoto")}</Text>
        ) : (
          !failed && (
            <Action
              variant="primary"
              title={playing ? t("screenPauseMotion") : t("screenPlayMotion")}
              onPress={() => setPlaying(!playing)}
            />
          )
        )}
        <View style={s.row}>
          <Action title={t("screenPrevious")} onPress={() => show(index - 1)} />
          <Action title={t("next")} onPress={() => show(index + 1)} />
        </View>
        <Action
          title={t("screenOpenThisPlace")}
          onPress={() => router.push(`/destination/${frame.id}`)}
        />
        {editorial?.routes.includes("/monument-time") && (
          <Action
            title={t("screenCompareArchivalModernTajPhotos")}
            onPress={() => router.push("/monument-time")}
          />
        )}
      </View>
      <View style={s.row}>
        {frames.map((item, i) => (
          <PressableScale
            key={item.id}
            accessibilityLabel={"Show " + item.place}
            accessibilityState={{ selected: index === i }}
            onPress={() => show(i)}
            style={{
              flexGrow: 1,
              flexBasis: 130,
              padding: 8,
              gap: 6,
              borderWidth: 2,
              borderRadius: 14,
              backgroundColor: G.surface,
              borderColor: index === i ? G.action : G.line,
            }}
          >
            <Image source={item.image} style={{ height: 94, width: "100%", borderRadius: 8 }} />
            <Text style={s.body}>{item.place}</Text>
          </PressableScale>
        ))}
      </View>
      <Action title={t("screenPhotoCreditsAndLicenses")} onPress={() => router.push("/credits")} />
      <Action title={t("screenBrowseLandmarkFilms")} onPress={() => router.push("/videos")} />
      <Action title={t("screenAJourneyThroughTime")} onPress={() => router.push("/history")} />
    </JourneyScreen>
  );
}
