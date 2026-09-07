import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { router } from "expo-router";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";
import { getPlaces, type Place } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width * 0.9;
const SPACING = (width - CARD_WIDTH) / 2;

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1200";

function toHero(p: Place) {
  return {
    id: p.id,
    title: p.name,
    subtitle: p.historyBrief ?? p.stateName ?? "",
    image: { uri: p.images[0] ?? PLACEHOLDER_IMAGE },
    placeId: p.id,
  };
}

/**
 * Immersive hero: full-bleed slides with scroll-driven parallax on the
 * image, a scale+fade on the neighbouring slides for depth, content that
 * drifts up slower than the card (z-depth), and a breathing CTA.
 * Auto-advance pauses while the user is dragging.
 */
export default function HeroCarousel() {
  const scrollX = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const destinationState = useAppStore((s: any) => s.destinationState) as
    | string
    | null;

  const { data } = useApiQuery(
    (signal) =>
      getPlaces(
        destinationState ? { state: destinationState, limit: 8 } : { limit: 8 },
        signal
      ),
    [destinationState]
  );
  const items = useMemo(() => (data?.items ?? []).map(toHero), [data]);

  // Auto-advance only when not dragging
  useEffect(() => {
    if (items.length < 2) return;

    const timer = setInterval(() => {
      if (isDragging.value) return;

      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [items.length, isDragging]);

  const listRef = useRef<Animated.FlatList<any>>(null);

  useEffect(() => {
    if (items.length < 2) return;
    listRef.current?.scrollToOffset({
      offset: activeIndex * CARD_WIDTH,
      animated: true,
    });
  }, [activeIndex, items.length]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
    onBeginDrag: () => {
      isDragging.value = true;
    },
    onEndDrag: () => {
      isDragging.value = false;
    },
  });

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / CARD_WIDTH);
    setActiveIndex(Math.min(index, Math.max(items.length - 1, 0)));
  };

  if (items.length === 0) return null;

  return (
    <View>
      <Animated.FlatList
        ref={listRef}
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH}
        decelerationRate="fast"
        contentContainerStyle={{
          paddingHorizontal: SPACING,
        }}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumEnd}
        renderItem={({ item, index }) => (
          <HeroSlide
            item={item}
            index={index}
            scrollX={scrollX}
            placeId={item.placeId}
          />
        )}
      />

      {/* Progress pagination — segments fill up as slides pass */}
      <View style={styles.dots}>
        {items.map((_, i) => (
          <Segment key={i} index={i} scrollX={scrollX} count={items.length} />
        ))}
      </View>
    </View>
  );
}

function HeroSlide({
  item,
  index,
  scrollX,
  placeId,
}: {
  item: { id: string; title: string; subtitle: string; image: { uri: string } };
  index: number;
  scrollX: SharedValue<number>;
  placeId: string;
}) {
  const position = useDerivedValue(() => {
    const center = index * CARD_WIDTH;
    return (scrollX.value - center) / CARD_WIDTH; // 0 = centered
  });

  // Parallax: image pans at half the scroll speed
  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(position.value, [-1, 1], [-60, 60], Extrapolation.CLAMP) },
    ],
  }));

  // Neighbouring slides sink back slightly
  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(position.value, [-1, 0, 1], [0.92, 1, 0.92], Extrapolation.CLAMP) },
      { translateY: interpolate(position.value, [-1, 0, 1], [14, 0, 14], Extrapolation.CLAMP) },
    ],
    opacity: interpolate(position.value, [-1, 0, 1], [0.6, 1, 0.6], Extrapolation.CLAMP),
  }));

  // Content floats slower than the card → z-depth
  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(position.value, [-1, 1], [30, -30], Extrapolation.CLAMP) },
      { translateY: interpolate(position.value, [-1, 0, 1], [10, 0, 10], Extrapolation.CLAMP) },
    ],
    opacity: interpolate(position.value, [-0.7, 0, 0.7], [0, 1, 0], Extrapolation.CLAMP),
  }));

  // Breathing "Explore" pulse
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withDelay(
      1200,
      withRepeat(
        withTiming(1.05, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View style={[styles.slideWrap, cardStyle]}>
      <View style={styles.card}>
        <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
          <Animated.Image
            source={item.image}
            style={[StyleSheet.absoluteFill, styles.image]}
          />
        </Animated.View>

        <LinearGradient
          colors={["rgba(9,9,11,0.1)", "rgba(9,9,11,0.45)", "rgba(9,9,11,0.92)"]}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View style={[styles.content, contentStyle]}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>✦ FEATURED</Text>
          </View>

          <Text style={styles.title}>{item.title}</Text>

          <Text style={styles.subtitle} numberOfLines={2}>
            {item.subtitle}
          </Text>

          <PressableScale
            style={[styles.button, pulseStyle]}
            onPress={() => router.push(`/destination/${placeId}` as any)}
          >
            <Text style={styles.buttonText}>Explore Now →</Text>
          </PressableScale>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function Segment({
  index,
  scrollX,
  count,
}: {
  index: number;
  scrollX: SharedValue<number>;
  count: number;
}) {
  const style = useAnimatedStyle(() => {
    const progress = interpolate(
      scrollX.value / CARD_WIDTH,
      [index - 1, index, index + 1],
      [0, 1, 0],
      Extrapolation.CLAMP
    );

    return {
      opacity: interpolate(progress, [0, 1], [0.35, 1], Extrapolation.CLAMP),
      backgroundColor: interpolateColor(
        progress,
        [0, 1],
        ["rgba(255,255,255,0.25)", COLORS.primary]
      ),
      transform: [{ scaleX: interpolate(progress, [0, 1], [1, 1.6]) }],
    };
  });

  if (count < 2) return null;

  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  slideWrap: {
    width: CARD_WIDTH,
    marginRight: 0,
  },

  card: {
    height: 340,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
  },

  image: {
    width: "112%",
    height: "100%",
    resizeMode: "cover",
  },

  content: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 24,
  },

  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,107,53,0.18)",
    borderColor: "rgba(255,107,53,0.5)",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 14,
  },

  badgeText: {
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.tiny,
    letterSpacing: 1.5,
  },

  title: {
    color: "white",
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.display,
    lineHeight: 46,
    textShadowColor: "rgba(0,0,0,0.55)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 10,
  },

  subtitle: {
    color: "#D4D4D8",
    marginTop: 10,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },

  button: {
    marginTop: 20,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 30,
    alignSelf: "flex-start",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: 8,
  },

  buttonText: {
    color: "white",
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
  },

  dots: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 18,
    gap: 6,
  },

  dot: {
    width: 16,
    height: 4,
    borderRadius: 2,
  },
});
