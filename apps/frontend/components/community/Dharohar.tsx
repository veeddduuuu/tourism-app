import { useState } from "react";
import { Keyboard, View } from "react-native";
import { router } from "expo-router";

import { isCatalogPlaceId } from "../place/placeContext";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getConservationProjects } from "../../services/endpoints/community";
import { getPlace, getPlaces } from "../../services/endpoints/places";
import { ApiError } from "../../services/http";
import { TextInput } from "../common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { communityStyles, SourceAction } from "./CommunityDetails";

const indiaDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

function PlaceOptions({ query, select }: { query: string; select: (id: string) => void }) {
  const { data, loading, error, refetch } = useApiQuery(signal => getPlaces({ search: query, limit: 12 }, signal), [query]);
  return <View style={s.group}>
    <QueryFeedback loading={loading} error={error} retry={refetch}
      empty={data?.items.length === 0 ? "No catalog places match this name." : undefined} />
    {data?.items.map(place => <Action key={place.id}
      title={[place.name, place.cityName, place.stateName].filter(Boolean).join(" · ")}
      onPress={() => select(place.id)} />)}
    {!!data && data.total > data.items.length && <Text style={s.secondary}>Use a more specific place name for fewer results.</Text>}
  </View>;
}

function Conservation({ placeId }: { placeId: string }) {
  const place = useApiQuery(signal => getPlace(placeId, signal), [placeId]);
  const { data, loading, error, refetch } = useApiQuery(signal => getConservationProjects(placeId, signal), [placeId]);
  const missing = error instanceof ApiError && error.status === 404;
  return <>
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>{place.data?.name ?? "Conservation projects"}</Text>
      {place.data && <Action title={`Open ${place.data.name} in the place guide`} onPress={() =>
        router.push({ pathname: "/place-hub", params: { id: placeId } })} />}
    </View>
    <QueryFeedback loading={loading} error={missing ? null : error} retry={refetch}
      empty={missing || data?.projects.length === 0 ? "No approved conservation projects for this place." : undefined} />
    {data?.projects.map((project, index) => <View key={`${project.source}-${index}`} style={communityStyles.panel}>
      <Text accessibilityRole="header" style={s.heading}>{project.partner}</Text>
      <Text style={s.secondary}>Reviewed {indiaDate.format(new Date(project.reviewedAt))}</Text>
      <SourceAction title="Project source" url={project.source} />
      {project.updates.length ? <>
        <Text accessibilityRole="header" style={s.heading}>Project updates</Text>
        {project.updates.map((update, updateIndex) => <View key={`${update.source}-${updateIndex}`} style={s.group}>
          <Text style={s.secondary}>{indiaDate.format(new Date(update.publishedAt))}</Text>
          <Text style={s.body}>{update.summary}</Text>
          <SourceAction title="Update source" url={update.source} />
        </View>)}
      </> : <Text style={s.secondary}>No published updates yet.</Text>}
    </View>)}
  </>;
}

export default function Dharohar({ initialPlaceId }: { initialPlaceId?: string }) {
  const [selected, setSelected] = useState(isCatalogPlaceId(initialPlaceId) ? initialPlaceId.toLowerCase() : "");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  function submit() {
    if (draft.trim().length < 2) return;
    Keyboard.dismiss();
    setQuery(draft.trim());
  }

  return <JourneyScreen light parent="/showcase" title="Dharohar Sevak"
    intro="Read reviewed conservation projects and updates for a catalog place.">
    {selected ? <>
      <Action title="Choose another place" onPress={() => setSelected("")} />
      <Conservation key={selected} placeId={selected} />
    </> : <>
      <View style={communityStyles.panel}>
        <Text style={s.body}>Place name</Text>
        <TextInput accessibilityLabel="Place name" value={draft} maxLength={100}
          placeholder="Enter a monument or heritage site" returnKeyType="search" onSubmitEditing={submit}
          onChangeText={value => { setDraft(value); setQuery(""); }} />
        <Action title="Find places" variant="primary" disabled={draft.trim().length < 2} onPress={submit} />
      </View>
      {!!query && <PlaceOptions key={query} query={query} select={setSelected} />}
    </>}
  </JourneyScreen>;
}
