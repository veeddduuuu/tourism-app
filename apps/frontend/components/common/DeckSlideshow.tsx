import React, { useCallback, useEffect, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, StyleSheet, useWindowDimensions, View, Text } from "react-native";
import { Pressable } from "./EditorialControls";
import Animated, {
  Extrapolation,
  useReducedMotion,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

import COLORS from "../../constants/colors";

type Props<T> = {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  renderSlide: (item: T, index: number) => React.ReactNode;
  height: number;
  autoPlayMs?: number;
};

/**
 * Paging card deck: neighbors scale back, dots track progress.
 * Horizontal ScrollView never grows vertically — height is explicit.
 */
export default function DeckSlideshow<T>({
  data,
  keyExtractor,
  renderSlide,
  height,
  autoPlayMs,
}: Props<T>) {
  const { width, fontScale } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const [readAll, setReadAll] = useState(false);
  const readable = readAll || width < 700 || fontScale > 1 || reduceMotion;
  const deckWidth = containerWidth || width;
  const cardWidth = Math.max(1, Math.min(deckWidth * 0.86, deckWidth - 48));
  const gap = 14;
  const interval = cardWidth + gap;
  const sidePad = (deckWidth - cardWidth) / 2;

  const scrollX = useSharedValue(0);
  const dragging = useSharedValue(false);
  const [index, setIndex] = useState(0);
  const listRef = useRef<Animated.FlatList<T>>(null);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.value = e.contentOffset.x;
    },
    onBeginDrag: () => {
      dragging.value = true;
    },
    onEndDrag: () => {
      dragging.value = false;
    },
  });

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / interval);
    setIndex(Math.max(0, Math.min(next, data.length - 1)));
  };

  useEffect(() => {
    if (readable || !autoPlayMs || data.length < 2) return;
    const id = setInterval(() => {
      if (dragging.value) return;
      setIndex((prev) => {
        const next = (prev + 1) % data.length;
        listRef.current?.scrollToOffset({
          offset: next * interval,
          animated: true,
        });
        return next;
      });
    }, autoPlayMs);
    return () => clearInterval(id);
  }, [autoPlayMs, data.length, dragging, interval, readable]);

  const renderItem = useCallback(
    ({ item, index: i }: { item: T; index: number }) => (
      <SlideFrame
        index={i}
        scrollX={scrollX}
        interval={interval}
        cardWidth={cardWidth}
        gap={gap}
        height={height}
      >
        {renderSlide(item, i)}
      </SlideFrame>
    ),
    [cardWidth, gap, height, interval, renderSlide, scrollX]
  );

  if (data.length === 0) return null;

  const go = (next: number) => { setIndex(next); listRef.current?.scrollToOffset({ offset: next * interval, animated: !reduceMotion }); };
  if (readable) return <View style={{ gap: 16, padding: 16 }}>{data.map((item, i) => <View key={keyExtractor(item, i)}>{renderSlide(item, i)}</View>)}</View>;
  return (
    <View onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        <Pressable accessibilityRole="button" disabled={index === 0} accessibilityState={{ disabled: index === 0 }} onPress={() => go(index - 1)} style={{ padding: 12, minHeight: 44 }}><Text style={{ color: '#FFD166' }}>Previous card</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => setReadAll(true)} style={{ padding: 12, minHeight: 44 }}><Text style={{ color: '#FFD166' }}>Read all cards</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={index === data.length - 1} accessibilityState={{ disabled: index === data.length - 1 }} onPress={() => go(index + 1)} style={{ padding: 12, minHeight: 44 }}><Text style={{ color: '#FFD166' }}>Next card</Text></Pressable>
      </View>
      <Animated.FlatList
        ref={listRef}
        horizontal
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        decelerationRate="fast"
        disableIntervalMomentum
        nestedScrollEnabled
        directionalLockEnabled
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumEnd}
        contentContainerStyle={{
          paddingHorizontal: sidePad,
          alignItems: "stretch",
        }}
        getItemLayout={(_, i) => ({
          length: interval,
          offset: interval * i,
          index: i,
        })}
        style={{ flexGrow: 0, flexShrink: 0, height }}
      />
      {data.length > 1 ? (
        <View style={styles.dots}>
          {data.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SlideFrame({
  index,
  scrollX,
  interval,
  cardWidth,
  gap,
  height,
  children,
}: {
  index: number;
  scrollX: SharedValue<number>;
  interval: number;
  cardWidth: number;
  gap: number;
  height: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const p = (scrollX.value - index * interval) / interval;
    return {
      transform: [
        {
          scale: interpolate(p, [-1, 0, 1], [0.92, 1, 0.92], Extrapolation.CLAMP),
        },
      ],
      opacity: interpolate(p, [-1, 0, 1], [0.55, 1, 0.55], Extrapolation.CLAMP),
    };
  });

  return (
    <Animated.View
      style={[
        { width: cardWidth, height, marginRight: gap },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  dotActive: {
    width: 18,
    backgroundColor: COLORS.primary,
  },
});
