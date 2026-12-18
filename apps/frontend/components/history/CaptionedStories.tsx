import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Captions, Quote } from "lucide-react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import {
  ATTRIBUTED_QUOTES,
  CAPTIONED_SHORT_STORIES,
} from "../../constants/historyEnrichment";
import { typeStyles } from "../../constants/typography";

export function CaptionedShortStoriesSection() {
  const [storyIdx, setStoryIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);

  const story = CAPTIONED_SHORT_STORIES[storyIdx];
  const frame = story.frames[frameIdx] ?? story.frames[0];

  const selectStory = (nextIdx: number) => {
    setStoryIdx(nextIdx);
    setFrameIdx(0);
  };

  return (
    <View style={styles.card}>
      <View style={[s.row, { alignItems: "center", gap: 8 }]}>
        <Captions color={G.action} size={20} />
        <Text accessibilityRole="header" style={s.heading}>
          Captioned short stories
        </Text>
      </View>

      <View style={s.row}>
        {CAPTIONED_SHORT_STORIES.map((item, idx) => {
          const active = idx === storyIdx;
          return (
            <PressableScale
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Short story: ${item.title}`}
              accessibilityState={{ selected: active }}
              onPress={() => selectStory(idx)}
              style={[styles.pill, active && styles.pillActive]}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {item.region}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      <Text style={styles.meta}>
        {story.era} · {story.region}
      </Text>
      <Text style={s.heading}>{story.title}</Text>

      {story.image && failed !== story.id ? (
        <View style={styles.photoBox}>
          <Image
            source={story.image}
            onError={() => setFailed(story.id)}
            resizeMode="cover"
            style={{ width: "100%", height: "100%" }}
            accessibilityLabel={story.imageAlt}
          />
        </View>
      ) : null}

      <View style={styles.captionBox} accessibilityLiveRegion="polite">
        <Text style={styles.captionHeading}>
          Frame {frameIdx + 1} of {story.frames.length} · {frame.caption}
        </Text>
        <Text style={s.body}>{frame.detail}</Text>
      </View>

      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <Action
          title="Previous frame"
          disabled={frameIdx === 0}
          onPress={() => setFrameIdx(Math.max(0, frameIdx - 1))}
        />
        <Action
          title="Next frame"
          disabled={frameIdx === story.frames.length - 1}
          onPress={() => setFrameIdx(Math.min(story.frames.length - 1, frameIdx + 1))}
        />
      </View>

      {!!story.credit && (
        <Text style={s.secondary}>
          Photo: {story.credit}
          {story.license ? ` · ${story.license}` : ""} · Source: {story.source}
        </Text>
      )}

      {!!story.placeId && (
        <Action
          title={`Explore ${story.region} landmark`}
          onPress={() => router.push(`/destination/${story.placeId}`)}
        />
      )}
    </View>
  );
}

export function AttributedQuotesSection() {
  const [index, setIndex] = useState(0);
  const current = ATTRIBUTED_QUOTES[index];

  return (
    <View style={styles.card}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <View style={[s.row, { alignItems: "center", gap: 8 }]}>
          <Quote color={G.emphasis} size={20} />
          <Text accessibilityRole="header" style={s.heading}>
            Attributed quotes
          </Text>
        </View>
        <Text style={s.secondary}>
          {index + 1} / {ATTRIBUTED_QUOTES.length}
        </Text>
      </View>

      <View style={styles.quoteBox} accessibilityLiveRegion="polite">
        <Text selectable style={styles.quoteText}>
          “{current.quote}”
        </Text>
        <Text style={styles.speaker}>
          — {current.speaker} ({current.yearLabel})
        </Text>
        <Text style={s.secondary}>{current.workOrContext}</Text>
        <Text style={s.secondary}>Source: {current.sourceNote}</Text>
      </View>

      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <Action
          title="Previous quote"
          onPress={() => setIndex((i) => (i - 1 + ATTRIBUTED_QUOTES.length) % ATTRIBUTED_QUOTES.length)}
        />
        <Action
          title="Next quote"
          onPress={() => setIndex((i) => (i + 1) % ATTRIBUTED_QUOTES.length)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: G.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
  },
  pillActive: { backgroundColor: G.action, borderColor: G.action },
  pillText: { ...typeStyles.secondary, color: G.action, fontWeight: "700" },
  pillTextActive: { color: G.inverse },
  meta: {
    ...typeStyles.secondary,
    color: G.emphasis,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  photoBox: {
    width: "100%",
    aspectRatio: 16 / 10,
    maxHeight: 260,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: G.subtle,
  },
  captionBox: {
    backgroundColor: G.canvas,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  captionHeading: { ...typeStyles.body, fontWeight: "700", color: G.text },
  quoteBox: {
    backgroundColor: G.canvas,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    borderLeftWidth: 4,
    borderLeftColor: G.emphasis,
  },
  quoteText: { ...typeStyles.body, color: G.text, fontStyle: "italic" },
  speaker: { ...typeStyles.action, color: G.text },
});
