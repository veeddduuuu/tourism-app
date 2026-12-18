import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { eventDate } from "../../components/discovery/HistoryTimeline";
import { getHistoryEntry } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

export default function HistoryDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, refetch } = useApiQuery(signal => getHistoryEntry(id, signal), [id]);
  const entry = loading ? null : data;
  return (
    <JourneyScreen light parent="/history" title="Historical event">
      <QueryFeedback loading={loading} error={error} retry={refetch}
        empty={!entry ? "This event is unavailable." : undefined} />
      {entry && <>
        {!!eventDate(entry) && <Text style={s.secondary}>{eventDate(entry)}</Text>}
        <Text accessibilityRole="header" style={s.title}>{entry.eventTitle}</Text>
        {!!entry.placeName && <Text style={s.secondary}>{entry.placeName}</Text>}
        {!!entry.description && <Text style={s.body}>{entry.description}</Text>}
        {!!entry.placeId && <Action title={entry.placeName ? "Explore " + entry.placeName : "Explore this place"}
          onPress={() => router.push(`/destination/${entry.placeId}`)} />}
      </>}
    </JourneyScreen>
  );
}
