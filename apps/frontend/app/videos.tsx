import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useMemo, useRef, useState } from "react";
import { StyleSheet, type ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import { useSuvidha } from "../stores/suvidhaStore";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import PlaylistItem from "../components/videos/PlaylistItem";
import VideoStage from "../components/videos/VideoStage";
import { GUIDE as G } from "../constants/colors";
import { useApiQuery } from "../hooks/useApiQuery";
import {
  getVideo,
  getVideos,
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
  const { t } = useAppLanguage();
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
  const systemReduced = useReducedMotion();
  const reduceMotion = useSuvidha().reducedMotion || systemReduced;
  const [selection, setSelection] = useState<Selection | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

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
  const title = scopeName ? `Videos · ${scopeName}` : "Landmark films";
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

  const unavailable = list.error?.code === "video_catalog_not_ready";
  return (
    <JourneyScreen
      light
      scrollRef={scrollRef}
      parent="/explore"
      title={title}
      intro={t("screenCuratedModeratorApprovedLandmarkFilmsTapA")}
    >
      {!loading && !current && unavailable ? (
        <View style={s.group}>
          <Text style={s.body}>{t("screenLandmarkFilmsAreUnavailableRightNow")}</Text>
          <View style={s.row}>
            <Action title={t("tryAgain")} onPress={list.refetch} />
            <Action title={t("screenAJourneyThroughTime")} onPress={() => router.push("/history")} />
          </View>
        </View>
      ) : loading || !current ? (
        <>
          <QueryFeedback
            loading={loading}
            error={list.error ?? linked.error}
            retry={() => {
              list.refetch();
              if (videoId) linked.refetch();
            }}
            empty={emptyText}
          />
          {!loading && (
            <View style={s.row}>
              <Action title={t("screenAJourneyThroughTime")} onPress={() => router.push("/history")} />
              <Action title={t("screenStillPhotoGallery")} onPress={() => router.push("/cinema")} />
            </View>
          )}
        </>
      ) : (
        <>
          {linkUnavailable ? (
            <Text style={s.body}>
              {t("screenTheVideoYouOpenedIsnAposT")}</Text>
          ) : null}
          <VideoStage
            video={current}
            autoPlay={selection?.id === current.id && selection.autoPlay}
            loadKey={selection?.attempt ?? 0}
            index={index}
            total={playlist.length}
            onPrevious={index > 0 ? () => playAt(index - 1, false) : undefined}
            onNext={index < playlist.length - 1 ? () => playAt(index + 1, false) : undefined}
            onRetry={retry}
          />

          {/* Accessible text summary, captions note, and contextual discovery links */}
          <Action
            title={showTranscript ? t("screenHideVideoDetailsTranscript") : t("screenVideoDetailsTranscript")}
            onPress={() => setShowTranscript(!showTranscript)}
          />
          {showTranscript && (
            <View style={styles.transcriptCard}>
              <Text accessibilityRole="header" style={s.heading}>
                {t("screenAccessibleTextSummary")}</Text>
              <Text selectable style={s.body}>
                {current.description || "No written description provided for this curated film."}
              </Text>
              {!!current.language && (
                <Text style={s.secondary}>Spoken language: {current.language}</Text>
              )}
              <Text style={s.secondary}>
                Captions:{" "}
                {current.captionsUrl
                  ? t("screenCaptionTrackAvailableInPlayerControls")
                  : t("screenWrittenSummaryShownAboveWhenCaptionTrack")}
              </Text>
              {!!current.credit && (
                <Text style={s.secondary}>
                  Credit: {current.credit}
                  {current.license ? ` · ${current.license}` : ""}
                </Text>
              )}
            </View>
          )}

          <View style={s.row}>
            {!!current.placeId && (
              <Action
                title={`Explore ${current.placeName ?? "this place"}`}
                onPress={() => router.push(`/destination/${current.placeId}`)}
              />
            )}
            {!!current.stateName && (
              <Action
                title={`Story of ${current.stateName}`}
                onPress={() =>
                  router.push({ pathname: "/story", params: { state: current.stateName! } })
                }
              />
            )}
            <Action title={t("screenAJourneyThroughTime")} onPress={() => router.push("/history")} />
          </View>

          <Text style={s.heading} accessibilityRole="header">
            {t("screenPlaylist")}</Text>
          <View style={s.group}>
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
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  transcriptCard: {
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: G.line,
  },
});
