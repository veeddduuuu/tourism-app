import { useState } from "react";
import { Keyboard, View } from "react-native";

import { useApiQuery } from "../../hooks/useApiQuery";
import { getWorkshops } from "../../services/endpoints/community";
import { TextInput } from "../common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { communityStyles, SourceAction } from "./CommunityDetails";

const indiaTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

function Workshops({ city, craft }: { city: string; craft: string }) {
  const result = useApiQuery(signal => getWorkshops(city, craft, signal), [city, craft]);
  return <>
    <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch}
      empty={result.data?.items.length === 0 ? `No upcoming reviewed workshops match in ${city}.` : undefined} />
    {!!result.data?.items.length && <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>Upcoming workshops</Text>
      <Text style={s.secondary}>{result.data.notice}</Text>
      {result.data.items.map(workshop => <View key={workshop.id} style={communityStyles.panel}>
        <Text accessibilityRole="header" style={s.heading}>{workshop.craft}</Text>
        <Text style={s.body}>{workshop.artisan} · {workshop.city}</Text>
        <Text style={s.body}>
          {indiaTime.format(new Date(workshop.startsAt))} to {indiaTime.format(new Date(workshop.endsAt))} IST
        </Text>
        <SourceAction title={`Ask ${workshop.artisan} about availability`} url={workshop.inquiryUrl} />
        <SourceAction title="Workshop source" url={workshop.source} />
      </View>)}
    </View>}
  </>;
}

export default function Karigar({ initialCity = "" }: { initialCity?: string }) {
  const [city, setCity] = useState(initialCity.trim().slice(0, 100));
  const [craft, setCraft] = useState("");
  const [search, setSearch] = useState<{ city: string; craft: string } | null>(null);

  function submit() {
    if (!city.trim()) return;
    Keyboard.dismiss();
    setSearch({ city: city.trim(), craft: craft.trim() });
  }

  return <JourneyScreen light parent="/showcase" title="Karigar Connect"
    intro="Find upcoming artisan workshops and ask the artisan about availability.">
    <View style={communityStyles.panel}>
      <View style={s.group}>
        <Text style={s.body}>Workshop city</Text>
        <TextInput accessibilityLabel="Workshop city" value={city} maxLength={100}
          placeholder="Enter a city" returnKeyType="search" onSubmitEditing={submit}
          onChangeText={value => { setCity(value); setSearch(null); }} />
      </View>
      <View style={s.group}>
        <Text style={s.body}>Craft name (optional)</Text>
        <TextInput accessibilityLabel="Craft name (optional)" value={craft} maxLength={100}
          placeholder="Enter the full craft name" returnKeyType="search" onSubmitEditing={submit}
          onChangeText={value => { setCraft(value); setSearch(null); }} />
      </View>
      <Action title="Find workshops" variant="primary" disabled={!city.trim()} onPress={submit} />
    </View>
    {search && <Workshops key={JSON.stringify(search)} {...search} />}
  </JourneyScreen>;
}
