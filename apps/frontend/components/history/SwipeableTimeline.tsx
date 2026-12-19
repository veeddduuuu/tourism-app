import { useMemo, useRef, useState } from "react";
import { PanResponder, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import type { TimelineMilestone } from "../../constants/historyEnrichment";

interface Props {
  title?: string;
  milestones: TimelineMilestone[];
}

/**
 * Swipeable & button-navigable chronological milestone viewer.
 * Supports horizontal swipe gestures on touch/trackpad as well as explicit
 * Previous/Next buttons and direct milestone chips for keyboard accessibility.
 */
export default function SwipeableTimeline({ title = "Swipeable timeline", milestones }: Props) {
  const [index, setIndex] = useState(0);
  const safeIndex = Math.max(0, Math.min(index, Math.max(0, milestones.length - 1)));
  const current = milestones[safeIndex];
  const indexRef = useRef(safeIndex);
  indexRef.current = safeIndex;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) =>
          Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx < -35 && indexRef.current < milestones.length - 1) {
            setIndex(indexRef.current + 1);
          } else if (gesture.dx > 35 && indexRef.current > 0) {
            setIndex(indexRef.current - 1);
          }
        },
      }),
    [milestones.length]
  );

  if (!current) return null;

  return (
    <View style={styles.container}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <Text accessibilityRole="header" style={s.heading}>
          {title}
        </Text>
        <Text style={s.secondary}>
          {safeIndex + 1} / {milestones.length}
        </Text>
      </View>

      {/* Milestone pills */}
      <View style={s.row}>
        {milestones.map((item, idx) => {
          const active = idx === safeIndex;
          return (
            <PressableScale
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Milestone ${item.yearLabel}: ${item.title}`}
              accessibilityState={{ selected: active }}
              onPress={() => setIndex(idx)}
              style={[styles.yearPill, active && styles.yearPillActive]}
            >
              <Text style={[styles.yearPillText, active && styles.yearPillTextActive]}>
                {item.yearLabel}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {/* Swipeable stage */}
      <View {...panResponder.panHandlers} style={styles.card}>
        <Text style={styles.yearBadge}>{current.yearLabel}</Text>
        <Text accessibilityLiveRegion="polite" style={s.heading}>
          {current.title}
        </Text>
        <Text style={s.body}>{current.summary}</Text>
        <Text style={s.secondary}>Source: {current.source}</Text>
        {!!current.placeId && (
          <Action
            title="Open monument details"
            onPress={() => router.push(`/destination/${current.placeId}`)}
          />
        )}
      </View>

      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <Action
          title="Previous milestone"
          disabled={safeIndex === 0}
          onPress={() => setIndex(Math.max(0, safeIndex - 1))}
        />
        <Action
          title="Next milestone"
          disabled={safeIndex === milestones.length - 1}
          onPress={() => setIndex(Math.min(milestones.length - 1, safeIndex + 1))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: G.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  yearPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
  },
  yearPillActive: {
    backgroundColor: G.action,
    borderColor: G.action,
  },
  yearPillText: {
    ...typeStyles.secondary,
    color: G.action,
    fontWeight: "700",
  },
  yearPillTextActive: {
    color: G.inverse,
  },
  card: {
    backgroundColor: G.canvas,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  yearBadge: {
    ...typeStyles.secondary,
    color: G.emphasis,
    fontWeight: "700",
  },
});
