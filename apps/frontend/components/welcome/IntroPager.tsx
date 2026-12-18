import { Image } from "expo-image";
import { useEffect, useMemo } from "react";
import { AccessibilityInfo, PanResponder, Platform, StyleSheet, View, type ViewStyle } from "react-native";
import Button from "../common/Button";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";

const slides = [
  {
    title: "Discover India",
    body: "Find a place, a local dish or a celebration. Start with the Taj Mahal in Agra.",
    image: require("../../assets/images/curated/taj_today.jpg"),
    alt: "The Taj Mahal across its reflecting pool",
  },
  {
    title: "Plan your days",
    body: "Choose dates and a budget for Jaipur, then use your saved trip to make a packing list.",
    image: require("../../assets/images/aaroh-travel-poster.jpg"),
    alt: "An illustrated train passing Hawa Mahal in Jaipur",
  },
  {
    title: "Travel and remember",
    body: "Translate a phrase, collect a Passport stamp and save a Kerala memory in Safarnama.",
    image: require("../../assets/images/curated/kerala_backwater.jpg"),
    alt: "The backwaters of Kerala",
  },
];

export function resumeSlide(raw: string | null) {
  const index = Number(raw);
  return raw !== null && String(index) === raw && slides[index] ? index : -1;
}

export default function IntroPager({ index, move, finish, tour }: {
  index: number; move: (index: number) => void; finish: () => void; tour: () => void;
}) {
  const slide = slides[index];
  const last = index === slides.length - 1;
  const position = `Step ${index + 1} of ${slides.length}`;
  useEffect(() => {
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(`${position}. ${slide.title}`);
  }, [position, slide]);
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 2,
    onPanResponderRelease: (_, { dx }) => {
      if (dx > 48) move(index - 1);
      if (dx < -48 && !last) move(index + 1);
    },
  }), [index, last, move]);

  return (
    <View style={s.group}>
      <View {...swipe.panHandlers} style={[s.group, { touchAction: "pan-y", userSelect: "none" } as ViewStyle & { touchAction: "pan-y" }]}>
        <Image pointerEvents="none" source={slide.image} accessible accessibilityLabel={slide.alt} style={s.art} contentFit="cover" />
        <View accessibilityLiveRegion="polite" style={s.copy}>
          <Text style={s.position}>{position}</Text>
          <Text accessibilityRole="header" style={s.title}>{slide.title}</Text>
          <Text style={s.body}>{slide.body}</Text>
        </View>
      </View>
      {last && <Button title="Try the tour" onPress={tour} />}
      <Button variant={last ? "secondary" : "primary"} title={last ? "Explore on my own" : "Next"} onPress={last ? finish : () => move(index + 1)} />
      <Button title="Back" variant="secondary" onPress={() => move(index - 1)} />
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
