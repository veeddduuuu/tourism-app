import { useState } from "react";
import { Image, Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MapPin } from "lucide-react-native";
import { Directions, PlaceUnavailable } from "../../components/common/PlaceAccess";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import PressableScale from "../../components/common/PressableScale";
import SavePlaceButton from "../../components/common/SavePlaceButton";
import CheckInButton from "../../components/passport/CheckInButton";
import { ManualCheckIn } from "../../components/passport/ManualPassport";

import { CURATED_BY_ID } from "../../constants/curatedMedia";
import PlaceCarousel from "../../components/common/PlaceCarousel";
import { getNearbyPlaces, getPlace } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

export default function DestinationDetails() {
  const setDestinationState = useAppStore((state) => state.setDestinationState);
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = Array.isArray(id) ? id[0] : id;
  const [photo, setPhoto] = useState<{ id: string; index: number } | null>(null);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [showSources, setShowSources] = useState(false);
  const [sourceFailed, setSourceFailed] = useState(false);

  const { data: place, loading, error, refetch } = useApiQuery(
    (signal) => getPlace(placeId, signal),
    [placeId]
  );
  // Real coordinates from the catalog: nearest other places within 10 km.
  const nearby = useApiQuery(
    (signal) => getNearbyPlaces(placeId, { radiusKm: 10, limit: 6 }, signal),
    [placeId]
  );

  if (loading || error || !place) return <PlaceUnavailable loading={loading} error={error} retry={refetch} />;

  const curated = CURATED_BY_ID.get(place.id);
  const photos = [...(curated ? [curated.image] : []), ...place.images.map((uri) => ({ uri }))];
  const photoIndex = photo?.id === place.id ? photo.index : 0;
  const image = photos[photoIndex] ?? photos[0];
  const photoKey = `${place.id}:${photoIndex}`;

  const context = { city: place.cityName ?? "", place: place.name, destination: place.stateName ?? "" };
  const source = place.attribution?.url || place.wikipediaUrl;
  return <JourneyScreen light title={place.name} parent="/states">
    <View style={s.group}>
      {image && failedPhoto !== photoKey ?
        <View style={{ width: "100%", aspectRatio: 4 / 3, maxHeight: 420, borderRadius: 18, overflow: "hidden" }}>
          <Image accessibilityLabel={`Photograph of ${place.name}`} source={image} onError={() => setFailedPhoto(photoKey)}
            resizeMode="cover" style={{ width: "100%", height: "100%" }} />
        </View> :
        <View style={s.row}><MapPin size={24} color={G.action} /><Text style={s.secondary}>Photo unavailable</Text></View>}
      <Text style={s.secondary}>{[place.cityName, place.stateName, place.category, place.rating && `★ ${place.rating}`].filter(Boolean).join(" · ")}</Text>
      {!!curated && photoIndex === 0 && <Text style={s.secondary}>Photo · {curated.author} · {curated.license}</Text>}
      <View style={s.row}>
        <SavePlaceButton light id={place.id} />
        {!!place.stateName && <Action variant="primary" title={`Plan a trip to ${place.cityName || place.stateName}`} onPress={() => {
          setDestinationState(place.stateName);
          router.push({ pathname: "/trip-preferences", params: { city: context.city } });
        }} />}
        {place.lat != null && place.lng != null && <Directions lat={place.lat} lng={place.lng} />}
      </View>
      {photos.length > 1 && <View style={s.row}>
        {photos.map((source, index) => <PressableScale key={index} accessibilityLabel={`Show photo ${index + 1} of ${photos.length}`}
          accessibilityState={{ selected: photoIndex === index }} onPress={() => setPhoto({ id: place.id, index })}>
          <Image source={source} style={{ width: 60, height: 60, borderRadius: 12, backgroundColor: G.subtle,
            borderWidth: photoIndex === index ? 3 : 0, borderColor: G.action }} />
        </PressableScale>)}
      </View>}
    </View>
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>Plan your visit</Text>
      <Text style={s.body}>{place.timings ? `Opening hours · ${place.timings}` : "Opening hours unavailable"}</Text>
      <Text style={s.body}>{place.entryFee == null ? "Entry fee unavailable" : place.entryFee === 0 ? "Listed entry fee · Free" : `Listed entry fee · ₹${place.entryFee.toLocaleString("en-IN")}`}</Text>
      {place.lat != null && place.lng != null && <Action title="See distance and direction" onPress={() =>
        router.push({ pathname: "/place-view", params: { id: place.id } })} />}
      <Action title={`Explore around ${place.cityName || place.name}`} onPress={() => router.push({ pathname: "/place-hub", params: context })} />
      <Action title={`Sthanik Gyaan · Ask about ${place.name}`} onPress={() =>
        router.push({ pathname: "/place-hub", params: { ...context, tab: "chat" } })} />
    </View>
    {!!place.historyBrief && <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>About this place</Text>
      <Text style={s.body}>{place.historyBrief}</Text>
    </View>}
    {!!(place.attribution || source || curated) && <Action title={showSources ? "Hide sources and credits" : "Sources and photo credits"}
      onPress={() => setShowSources(!showSources)} />}
    {showSources && <View style={s.group}>
      {curated && <Action title={`Photo by ${curated.author} · ${curated.license}`} onPress={() => router.push("/credits")} />}
      {source ? <Action title={place.attribution?.text || "Read more on Wikipedia"} onPress={() =>
        void Linking.openURL(source).catch(() => setSourceFailed(true))} /> :
        !!place.attribution?.text && <Text style={s.body}>{place.attribution.text}</Text>}
      {sourceFailed && <Text selectable style={s.body}>Couldn’t open the source. {source}</Text>}
      {!!place.attribution?.license && <Text style={s.secondary}>Text licensed {place.attribution.license}</Text>}
      {!!place.attribution?.imageCredit && <Text style={s.secondary}>{place.attribution.imageCredit}</Text>}
    </View>}
    {place.lat != null && place.lng != null && <CheckInButton key={place.id} placeId={place.id} placeName={place.name} />}
    <ManualCheckIn place={place} />
    <View style={s.row}>
      <Action title={`Videos of ${place.name}`} onPress={() => router.push({ pathname: "/videos", params: { placeId: place.id, placeName: place.name } })} />
      {!!place.cityName && <Action title={`Hotels and restaurants in ${place.cityName}`} onPress={() => router.push({ pathname: "/listings", params: { city: context.city } })} />}
    </View>
    <QueryFeedback loading={nearby.loading} error={nearby.error} retry={nearby.refetch} />
    {!!nearby.data?.length && <PlaceCarousel light allStops places={nearby.data} title="Nearby places" />}
  </JourneyScreen>;
}
