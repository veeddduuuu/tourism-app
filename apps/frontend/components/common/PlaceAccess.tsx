import { router } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import { ApiError } from "../../services/http";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "./JourneyScreen";
import Text from "./ReadableText";

export function PlaceUnavailable({ loading, error, retry }: { loading: boolean; error: unknown; retry: () => void }) {
  const missing = !error || (error instanceof ApiError && [400, 404].includes(error.status));
  return <JourneyScreen light title="Place details" parent="/explore">
    {!loading && missing ? <Text style={s.body}>We couldn’t find this place. Try searching by name.</Text> :
      <QueryFeedback loading={loading} error={error} retry={retry} />}
    <Action title="Search India" onPress={() => router.push("/search")} />
  </JourneyScreen>;
}

export function Directions({ lat, lng }: { lat: number; lng: number }) {
  const [failed, setFailed] = useState(false);
  return <>
    <Action title="Directions in Google Maps ↗" onPress={() => {
      setFailed(false);
      void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`).catch(() => setFailed(true));
    }} />
    {failed && <Text style={s.body} selectable>Maps couldn’t open. Copy these coordinates into your map app. {lat}, {lng}</Text>}
  </>;
}
