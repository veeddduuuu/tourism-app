import React from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Film } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as COLORS } from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import type { PlaceVideo } from "../../services/contracts";
import { formatDuration, placeLine, spokenDuration } from "./format";

interface Props {
  video: PlaceVideo;
  /** True for the video currently loaded in the player. */
  active: boolean;
  onPress: () => void;
}

/** One playlist row: thumbnail, title, duration and where it was filmed. */
export default function PlaylistItem({ video, active, onPress }: Props) {
  const where = placeLine(video);
  const meta = [formatDuration(video.durationS), where].filter(Boolean).join(" · ");
  const label = [
    video.title,
    spokenDuration(video.durationS),
    where,
    active ? "selected" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <PressableScale
      style={[styles.row, active && styles.rowActive]}
      onPress={onPress}
      haptic={false}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={active ? undefined : "Plays this video"}
      accessibilityState={{ selected: active }}
    >
      <View style={styles.thumb}>
        {video.thumbnailUrl ? (
          <Image
            source={{ uri: video.thumbnailUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessible={false}
          />
        ) : (
          <Film color={COLORS.secondary} size={22} />
        )}
      </View>
      <View style={styles.info}>
        {active ? <Text style={styles.nowPlaying}>Selected</Text> : null}
        <Text style={styles.title}>
          {video.title}
        </Text>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 4,
    minHeight: TOUCH_TARGET,
    padding: SPACING.sm,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  rowActive: {
    borderColor: COLORS.action,
    backgroundColor: COLORS.subtle,
  },
  thumb: {
    width: 112,
    aspectRatio: 16 / 9,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    gap: 2,
  },
  nowPlaying: {
    color: COLORS.action,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.small,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  meta: {
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
});
