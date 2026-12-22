import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { Image } from "expo-image";
import { useEffect, useMemo } from "react";
import { AccessibilityInfo, PanResponder, Platform, StyleSheet, View, type ViewStyle } from "react-native";
import Button from "../common/Button";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";

const slides = [
  {
    title: "introDiscover",
    body: "introDiscoverBody",
    image: require("../../assets/images/curated/taj_today.jpg"),
    alt: "introDiscoverAlt",
  },
  {
    title: "introPlan",
    body: "introPlanBody",
    image: require("../../assets/images/aaroh-travel-poster.jpg"),
    alt: "introPlanAlt",
  },
  {
    title: "introRemember",
    body: "introRememberBody",
    image: require("../../assets/images/curated/kerala_backwater.jpg"),
    alt: "introRememberAlt",
  },
] as const;

export function resumeSlide(raw: string | null) {
  const index = Number(raw);
  return raw !== null && String(index) === raw && slides[index] ? index : -1;
}

export default function IntroPager({ index, move, finish, tour }: {
  index: number; move: (index: number) => void; finish: () => void; tour: () => void;
}) {
  const { t, language, direction } = useAppLanguage();
  const slide = slides[index];
  const last = index === slides.length - 1;
  const number = new Intl.NumberFormat(language);
  const position = `${number.format(index + 1)} / ${number.format(slides.length)}`;
  const title = t(slide.title);
  useEffect(() => {
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(`${position}. ${title}`);
  }, [position, title]);
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 2,
    onPanResponderRelease: (_, { dx }) => {
      const swipeX = direction === "rtl" ? -dx : dx;
      if (swipeX > 48) move(index - 1);
      if (swipeX < -48 && !last) move(index + 1);
    },
  }), [direction, index, last, move]);

  return (
    <View style={s.group}>
      <View {...swipe.panHandlers} style={[s.group, { touchAction: "pan-y", userSelect: "none" } as ViewStyle & { touchAction: "pan-y" }]}>
        <Image pointerEvents="none" source={slide.image} accessible accessibilityLabel={t(slide.alt)} style={s.art} contentFit="cover" />
        <View accessibilityLiveRegion="polite" style={s.copy}>
          <Text style={s.position}>{position}</Text>
          <Text accessibilityRole="header" style={s.title}>{title}</Text>
          <Text style={s.body}>{t(slide.body)}</Text>
        </View>
      </View>
      {last && <Button title={t("tryTour")} onPress={tour} />}
      <Button variant={last ? "secondary" : "primary"} title={last ? t("exploreMyOwn") : t("next")} onPress={last ? finish : () => move(index + 1)} />
      <Button title={t("back")} variant="secondary" onPress={() => move(index - 1)} />
    </View>
  );
}

const s = StyleSheet.create({
  group: { gap: 16 },
  copy: { gap: 8 },
  art: { width: "100%", aspectRatio: 1.6, borderRadius: 20, backgroundColor: G.subtle },
  position: { ...typeStyles.action, color: G.emphasis },
  title: { ...typeStyles.headline, color: G.text },
  body: { ...typeStyles.body, color: G.secondary },
});
