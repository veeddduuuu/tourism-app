import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import StoryCard from "../components/common/StoryCard";
import { getStory } from '../services/endpoints';
import { useApiQuery } from '../hooks/useApiQuery';
import { useAppStore } from '../stores/appStore';

export default function StoryScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  const destinationState = useAppStore(store => store.destinationState);
  const state = (typeof params.state === 'string' && params.state.trim()) || destinationState || 'Maharashtra';
  const { data: story, loading, error, refetch } = useApiQuery(signal => getStory(state, signal), [state]);
  return <JourneyScreen light title={story?.title ?? `A story of ${state}`} parent="/states">
    {!destinationState && !params.state && <Text style={s.secondary}>Showing Maharashtra. Choose a state for another story.</Text>}
    <QueryFeedback loading={loading} error={error} retry={refetch}
      empty={!story?.narration ? "No story available here yet." : undefined} />
    {!loading && !error && story?.narration && <StoryCard story={story} />}
    <Action title="Browse states" onPress={() => router.push("/states")} />
  </JourneyScreen>;
}
