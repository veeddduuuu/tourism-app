import { useIsFocused } from "@react-navigation/native";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useEvent } from "expo";
import {
  VideoView,
  useVideoPlayer,
  type VideoSource,
  type VideoViewProps,
} from "expo-video";
import { Captions, RefreshCw, SkipBack, SkipForward, TriangleAlert } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as COLORS } from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import type { PlaceVideo } from "../../services/contracts";
import { placeLine } from "./format";

// `allowsFullscreen` is deprecated in expo-video 3 (SDK 54); this is its replacement.
const FULLSCREEN: VideoViewProps["fullscreenOptions"] = { enable: true };

interface Props {
  video: PlaceVideo;
  /** Start playing as soon as the source is loaded (only after a user choice). */
  autoPlay: boolean;
  /** Bump to reload the same video (Retry). */
  loadKey: number;
  index: number;
  total: number;
  /** Omitted at the start / end of the playlist. */
  onPrevious?: () => void;
  onNext?: () => void;
  onRetry: () => void;
}

/**
 * Player for the selected curated video, with its credit, captions note and
 * previous/next controls. One player instance serves the whole playlist:
 * switching videos swaps its source instead of creating a new player.
 */
export default function VideoStage({
  video,
  autoPlay,
  loadKey,
  index,
  total,
  onPrevious,
  onNext,
  onRetry,
}: Props) {
  const focused = useIsFocused();
  const player = useVideoPlayer(null, (p) => {
    p.loop = false;
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  // replaceAsync can reject on its own (bad URL) without a statusChange.
  const [loadFailed, setLoadFailed] = useState(false);

  const source = useMemo<VideoSource>(
    () => ({
      uri: video.mediaUrl,
      metadata: {
        title: video.title,
        artist: video.placeName ?? video.stateName ?? undefined,
        artwork: video.thumbnailUrl ?? undefined,
      },
    }),
    [video.mediaUrl, video.title, video.placeName, video.stateName, video.thumbnailUrl]
  );

  useEffect(() => {
    if (!focused) {
      player.pause();
      return;
    }
    let active = true;
    setLoadFailed(false);
    player.replaceAsync(source).then(
      () => {
        if (active && autoPlay) player.play();
      },
      () => {
        if (active) setLoadFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [player, source, loadKey, autoPlay, focused]);

  const failed = loadFailed || status === "error";
  // Only streams with embedded text tracks get a CC button in the native controls.
  const hasCaptionTracks =
    status === "readyToPlay" && player.availableSubtitleTracks.length > 0;
  const where = placeLine(video);
  const credit = [
    video.credit ? `Credit: ${video.credit}` : null,
    video.license ? `License: ${video.license}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.container}>
      {failed ? (
        <View
          style={styles.errorBox}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          <TriangleAlert color={COLORS.warning} size={28} />
          <Text style={styles.errorTitle}>This video can&apos;t be played right now.</Text>
          <Text style={styles.errorSub}>
            It may be unavailable, or your connection may have dropped.
          </Text>
          <View style={styles.errorActions}>
            <PressableScale
              style={styles.primaryBtn}
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel="Retry this video"
            >
              <RefreshCw color={COLORS.inverse} size={16} />
              <Text style={styles.primaryBtnText}>Retry</Text>
            </PressableScale>
            {onNext ? (
              <PressableScale
                style={styles.secondaryBtn}
                onPress={onNext}
                accessibilityRole="button"
                accessibilityLabel="Play next video"
              >
                <SkipForward color={COLORS.text} size={16} />
                <Text style={styles.secondaryBtnText}>Play next</Text>
              </PressableScale>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={styles.videoBox}>
          <VideoView
            player={player}
            style={styles.video}
            nativeControls
            fullscreenOptions={FULLSCREEN}
            contentFit="contain"
          />
          {status === "loading" ? (
            <View style={styles.loading}>
              <ActivityIndicator color={COLORS.action} accessibilityLabel="Loading video" />
            </View>
          ) : null}
        </View>
      )}

      <Text style={styles.title} accessibilityRole="header">
        {video.title}
      </Text>
      {where ? <Text style={styles.meta}>{where}</Text> : null}
      {video.description ? <Text style={styles.description}>{video.description}</Text> : null}
      {credit ? <Text style={styles.credit}>{credit}</Text> : null}
      {hasCaptionTracks || video.captionsUrl ? (
        <View style={styles.captions}>
          <Captions color={COLORS.emphasis} size={16} />
          <Text style={styles.captionsText}>
            {hasCaptionTracks
              ? "Captions available. Turn them on with the CC button in the player."
              : "Captions are available for this video."}
          </Text>
        </View>
      ) : null}

      <View style={styles.controls}>
        <PressableScale
          style={[styles.navBtn, !onPrevious && styles.navBtnDisabled]}
          onPress={onPrevious}
          disabled={!onPrevious}
          haptic={false}
          accessibilityRole="button"
          accessibilityLabel="Previous video"
          accessibilityState={{ disabled: !onPrevious }}
        >
          <SkipBack color={COLORS.text} size={18} />
          <Text style={styles.navText}>Previous</Text>
        </PressableScale>
        <Text style={styles.position}>
          {index + 1} of {total}
        </Text>
        <PressableScale
          style={[styles.navBtn, !onNext && styles.navBtnDisabled]}
          onPress={onNext}
          disabled={!onNext}
          haptic={false}
          accessibilityRole="button"
          accessibilityLabel="Next video"
          accessibilityState={{ disabled: !onNext }}
        >
          <Text style={styles.navText}>Next</Text>
          <SkipForward color={COLORS.text} size={18} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.sm,
  },
  videoBox: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  video: {
    flex: 1,
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  errorBox: {
    minHeight: 200,
    padding: SPACING.md,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
  },
  errorTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
    textAlign: "center",
  },
  errorSub: {
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    textAlign: "center",
  },
  errorActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.action,
  },
  primaryBtnText: {
    color: COLORS.inverse,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.edge,
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  title: {
    marginTop: SPACING.xs,
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
  },
  meta: {
    color: COLORS.emphasis,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  description: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  credit: {
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  captions: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
  },
  captionsText: {
    flexShrink: 1,
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  navBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  navBtnDisabled: {
    opacity: 0.4,
  },
  navText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  position: {
    color: COLORS.secondary,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
});
