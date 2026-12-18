import { useMemo } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import StoryCard from "../components/common/StoryCard";
import { RegionPicker } from "../components/discovery/CultureControls";
import VisualStoryReader from "../components/history/VisualStoryReader";
import { useApiQuery } from "../hooks/useApiQuery";
import { buildStateStoryDeck } from "../lib/historyReader";
import { getCatalogStates } from "../services/endpoints/catalog";
import { getHistory, getPlaces, getStory, getVideos } from "../services/endpoints";
import { useAppStore } from "../stores/appStore";

export default function StoryScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  const destinationState = useAppStore((store) => store.destinationState);
  const state =
    (typeof params.state === "string" && params.state.trim()) ||
    destinationState ||
    "Maharashtra";

  const statesQuery = useApiQuery((signal) => getCatalogStates(signal), []);
  const stateNames = useMemo(
    () => (statesQuery.data ?? []).map((st) => st.name).sort(),
    [statesQuery.data]
  );

  const { data: story, loading, error, refetch } = useApiQuery(
    (signal) => getStory(state, signal),
    [state]
  );
  const placesQuery = useApiQuery(
    (signal) => getPlaces({ state, limit: 8 }, signal),
    [state]
  );
  const historyQuery = useApiQuery(
    (signal) => getHistory({ limit: 30 }, signal),
    []
  );
  const videosQuery = useApiQuery(
    (signal) => getVideos({ state, limit: 6 }, signal),
    [state]
  );

  const stateHistory = useMemo(() => {
    const placeIds = new Set((placesQuery.data?.items ?? []).map((p) => p.id));
    return (historyQuery.data?.items ?? []).filter(
      (h) => h.placeId && placeIds.has(h.placeId)
    );
  }, [placesQuery.data, historyQuery.data]);

  const deck = useMemo(() => {
    if (!story?.narration) return null;
    return buildStateStoryDeck({
      story,
      places: placesQuery.data?.items ?? [],
      historyEntries: stateHistory,
      videos: videosQuery.data?.items ?? [],
    });
  }, [story, placesQuery.data, stateHistory, videosQuery.data]);

  return (
    <JourneyScreen
      light
      title={story?.title ?? `A story of ${state}`}
      parent="/states"
    >
      {!destinationState && !params.state && (
        <Text style={s.secondary}>
          Showing Maharashtra. Choose a state for another story.
        </Text>
      )}
      <View style={s.row}>
        <RegionPicker
          names={stateNames}
          value={state}
          change={(next) => {
            if (next) {
              router.replace({ pathname: "/story", params: { state: next } });
            }
          }}
          retry={statesQuery.error ? statesQuery.refetch : undefined}
        />
        <Action
          title={`Explore ${state}`}
          onPress={() => router.push({ pathname: "/state", params: { name: state } })}
        />
      </View>

      <QueryFeedback
        loading={loading}
        error={error}
        retry={refetch}
        empty={!story?.narration ? "No story available here yet." : undefined}
      />

      {!loading && !error && story?.narration && (
        <>
          {deck && (
            <VisualStoryReader
              deck={deck}
              route={`/story?state=${encodeURIComponent(state)}`}
              extraActions={
                <View style={s.row}>
                  <Action
                    title={`Landmark films · ${state}`}
                    onPress={() => router.push({ pathname: "/videos", params: { state } })}
                  />
                  <Action
                    title="A Journey Through Time"
                    onPress={() => router.push("/history")}
                  />
                </View>
              }
            />
          )}
          <Text accessibilityRole="header" style={s.heading}>
            Full narration & sources
          </Text>
          <StoryCard story={story} />
        </>
      )}

      <Action title="Browse states" onPress={() => router.push("/states")} />
    </JourneyScreen>
  );
}
