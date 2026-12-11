import { editorialStyles } from "../constants/editorialStyles";
import React, { useMemo, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";

import PressableScale from "../components/common/PressableScale";
import PlaylistItem from "../components/videos/PlaylistItem";
import VideoStage from "../components/videos/VideoStage";
import COLORS from "../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { useApiQuery } from "../hooks/useApiQuery";
import {
  getVideo,
  getVideos,
  type ApiError,
  type PlaceVideo,
} from "../services/endpoints";

/** The server caps a page at 50; a place or state playlist stays well under that. */
const PLAYLIST_LIMIT = 50;

type Param = string | string[];

function firstParam(value: Param | undefined): string | undefined {
  const v = (Array.isArray(value) ? value[0] : value)?.trim();
  return v ? v : undefined;
}

/** A deep-linked video only joins the playlist if it belongs to this scope. */
function inScope(video: PlaceVideo, placeId?: string, state?: string): boolean {
  if (placeId) return video.placeId === placeId;
  if (state) return video.stateName?.toLowerCase() === state.toLowerCase();
  return true;
}

// Opened from a deep link there is nothing to go back to; fall back to Home.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

function listErrorText(error: ApiError): string {
  if (error.code === "video_catalog_not_ready") return "Integration Pending — approved videos are not available in this catalog yet. AI Video Generation — Coming Soon.";
  if (error.code === "rate_limited") {
    return "Too many requests right now. Please wait a few minutes and try again.";
  }
  if (error.isNetworkError || error.isTimeout) {
    return "Couldn't reach Aaroh. Check your connection and try again.";
  }
  return "Couldn't load videos. Please try again.";
}

interface Selection {
  id: string;
  autoPlay: boolean;
  /** Bumped by Retry so the same video reloads. */
  attempt: number;
}

/**
 * Curated place videos (§5.11). Only curator-approved, hosted videos come
 * back from /videos; nothing here is generated on demand.
 */
export default function VideosScreen() {
  const params = useLocalSearchParams<{
    placeId?: Param;
    placeName?: Param;
    state?: Param;
    videoId?: Param;
  }>();
  const placeId = firstParam(params.placeId);
  const placeName = firstParam(params.placeName);
  const stateName = firstParam(params.state);
  const videoId = firstParam(params.videoId);

  const scrollRef = useRef<ScrollView>(null);
  const reduceMotion = useReducedMotion();
  const [selection, setSelection] = useState<Selection | null>(null);

  // A place scope wins over a state scope: a place video may have no state row
  // linked, so AND-ing both filters could hide it.
  const list = useApiQuery(
    (signal) =>
      getVideos(
        placeId
          ? { placeId, page: 1, limit: PLAYLIST_LIMIT }
          : { state: stateName, page: 1, limit: PLAYLIST_LIMIT },
        signal
      ),
    [placeId, stateName]
  );
  // A video opened from a feed may sit outside the first page; load it directly.
  const linked = useApiQuery(
    (signal) => (videoId ? getVideo(videoId, signal) : Promise.resolve(null)),
    [videoId]
  );

  const playlist = useMemo(() => {
    const items = list.data?.items ?? [];
    const extra = linked.data;
    if (!extra || items.some((v) => v.id === extra.id) || !inScope(extra, placeId, stateName)) {
      return items;
    }
    return [extra, ...items];
  }, [list.data, linked.data, placeId, stateName]);

  const loading = list.loading || (videoId != null && linked.loading);
  const defaultId =
    videoId && playlist.some((v) => v.id === videoId) ? videoId : playlist[0]?.id;
  const currentId =
    selection && playlist.some((v) => v.id === selection.id) ? selection.id : defaultId;
  const index = playlist.findIndex((v) => v.id === currentId);
  const current = index >= 0 ? playlist[index] : null;
  const linkUnavailable =
    videoId != null && !loading && !list.error && !playlist.some((v) => v.id === videoId);

  const scopeName =
    placeName ?? (placeId ? playlist[0]?.placeName ?? undefined : undefined) ?? stateName;
  const title = scopeName ? `Videos · ${scopeName}` : "Place videos";
  const emptyText = placeId
    ? "No curated videos for this place yet."
    : stateName
      ? `No curated videos for ${stateName} yet.`
      : "No curated videos yet.";

  const playAt = (i: number, scrollToPlayer: boolean) => {
    const video = playlist[i];
    if (!video) return;
    if (video.id !== currentId) setSelection({ id: video.id, autoPlay: true, attempt: 0 });
    if (scrollToPlayer) scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
  };

  const retry = () => {
    if (!current) return;
    setSelection({ id: current.id, autoPlay: true, attempt: (selection?.attempt ?? 0) + 1 });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        <PressableScale
          onPress={goBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </PressableScale>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.sub}>Hand-picked, hosted videos reviewed by our curators.</Text>

        <View style={styles.card}><Text style={styles.cardText}>AI Video Generation — Coming Soon. Only approved playable assets belong in this gallery; posters and existing background clips are not generated landmark films.</Text><PressableScale onPress={() => router.push('/feature/cinema' as never)} style={styles.btn}><Text style={styles.btnText}>Explore the cinematic roadmap</Text></PressableScale></View>
        {loading ? (
          <ActivityIndicator
            color={COLORS.primary}
            style={styles.spinner}
            accessibilityLabel="Loading videos"
          />
        ) : list.error ? (
          <View style={styles.card} accessibilityRole="alert">
            <Text style={styles.cardText}>{listErrorText(list.error)}</Text>
            <PressableScale
              style={styles.btn}
              onPress={list.refetch}
              accessibilityRole="button"
              accessibilityLabel="Retry loading videos"
            >
              <Text style={styles.btnText}>Retry</Text>
            </PressableScale>
          </View>
        ) : !current ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>{emptyText}</Text>
          </View>
        ) : (
          <>
            {linkUnavailable ? (
              <Text style={styles.notice}>
                The video you opened isn&apos;t available right now.
              </Text>
            ) : null}
            <VideoStage
              video={current}
              autoPlay={selection?.autoPlay ?? false}
              loadKey={selection?.attempt ?? 0}
              index={index}
              total={playlist.length}
              onPrevious={index > 0 ? () => playAt(index - 1, false) : undefined}
              onNext={index < playlist.length - 1 ? () => playAt(index + 1, false) : undefined}
              onRetry={retry}
            />
            <Text style={styles.section} accessibilityRole="header">
              Playlist
            </Text>
            <View style={styles.list}>
              {playlist.map((video, i) => (
                <PlaylistItem
                  key={video.id}
                  video={video}
                  active={video.id === currentId}
                  onPress={() => playAt(i, true)}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 60,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  backText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.title,
    ...editorialStyles.title,
  },
  sub: {
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  spinner: {
    marginTop: SPACING.xl,
  },
  notice: {
    marginBottom: SPACING.sm,
    color: COLORS.warning,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  card: {
    padding: SPACING.md,
    gap: SPACING.sm + 4,
    ...editorialStyles.cultureCard,
  },
  cardText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  btn: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
  },
  btnText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  section: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm + 4,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  list: {
    gap: SPACING.sm + 2,
  },
});
