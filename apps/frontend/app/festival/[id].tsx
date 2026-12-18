import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import FestivalReminder from "../../components/festivals/FestivalReminder";
import FestivalPhoto from "../../components/festivals/FestivalPhoto";
import { durationLabel, monthName, regionLabel } from "../../components/festivals/festivalFormat";
import { styles } from "../../components/discovery/CultureControls";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getFestival } from "../../services/endpoints";

export default function FestivalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: festival, loading, error, refetch } = useApiQuery(signal => getFestival(id, signal), [id]);
  const month = monthName(festival?.month);
  return <JourneyScreen light title={festival?.name ?? "Festival guide"} parent="/festivals">
    <QueryFeedback loading={loading} error={error} retry={refetch} />
    {!loading && !error && festival && <>
      <View style={s.group}>
        <FestivalPhoto name={festival.name} />
        <Text style={s.secondary}>{regionLabel(festival)}</Text>
        {!!festival.description && <Text style={s.body}>{festival.description}</Text>}
      </View>
      {!!festival.traditions && <View style={s.group}>
        <Text style={s.heading} accessibilityRole="header">Traditions</Text>
        <Text style={s.body}>{festival.traditions}</Text>
      </View>}
      <View style={styles.card}>
        <Text style={s.heading} accessibilityRole="header">Date details</Text>
        <Text style={s.body}>{[month ? `Usually in ${month}` : "Month unknown", durationLabel(festival.durationDays)].filter(Boolean).join(" · ")}</Text>
        <Text style={s.secondary}>Exact dates are unconfirmed. Check with the organiser before planning travel.</Text>
      </View>
      <FestivalReminder festivalId={festival.id} festivalName={festival.name} month={festival.month} />
    </>}
    <Action title="Browse festival calendar" onPress={() => router.navigate("/festivals")} />
  </JourneyScreen>;
}
