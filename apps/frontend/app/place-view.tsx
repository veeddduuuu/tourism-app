import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import LocalClothing from "../components/place/LocalClothing";
import { Directions } from "../components/common/PlaceAccess";
import Text from "../components/common/ReadableText";
import { GUIDE as G } from "../constants/colors";
import * as Location from "expo-location";
import { Navigation } from "lucide-react-native";

import type { Place } from "../services/contracts";
import { ResolvedPlace } from "../components/place/PlaceJourney";
import { hubLink, placeLocality, readPlaceContext, type PlaceParams } from "../components/place/placeContext";

/** Initial bearing from point 1 to point 2, degrees clockwise from true north. */
function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`;
}

type Status = "idle" | "asking" | "denied" | "tracking" | "error";

/** GPS distance and bearing to a catalog place, with a separate photo scanner. */
export default function PlaceViewScreen() {
  const context = readPlaceContext(useLocalSearchParams<PlaceParams>());
  return <ResolvedPlace context={context} route="viewer" key={JSON.stringify(context)}>
    {result => result.kind === "place" ? <PlaceCompass place={result.place} date={context.date} /> : null}
  </ResolvedPlace>;
}

function PlaceCompass({ place, date }: { place: Place; date?: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [fix, setFix] = useState<Location.LocationObject | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [headingAccuracy, setHeadingAccuracy] = useState<number | null>(null);
  const subs = useRef<Location.LocationSubscription[]>([]);

  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current++;
    subs.current.splice(0).forEach(sub => sub.remove());
    setFix(null);
    setHeading(null);
    setHeadingAccuracy(null);
    setStatus("idle");
  }, []);
  useFocusEffect(useCallback(() => stop, [stop]));

  async function start() {
    stop();
    const session = generation.current;
    setStatus("asking");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (generation.current !== session) return;
      if (permission.status !== "granted") { setStatus("denied"); return; }
      const position = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 5 },
        loc => { if (generation.current === session) setFix(loc); },
        () => { if (generation.current === session) { stop(); setStatus("error"); } },
      );
      if (generation.current !== session) { position.remove(); return; }
      subs.current.push(position);
      setStatus("tracking");
      if (Platform.OS !== "web") {
        const compass = await Location.watchHeadingAsync(h => {
          if (generation.current !== session) return;
          setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
          setHeadingAccuracy(h.accuracy);
        }).catch(() => null);
        if (compass && generation.current === session) subs.current.push(compass);
        else compass?.remove();
      }
    } catch {
      if (generation.current === session) { stop(); setStatus("error"); }
    }
  }

  const { lat, lng } = place;
  const coords = fix?.coords;
  const dist = coords && lat != null && lng != null ? distanceM(coords.latitude, coords.longitude, lat, lng) : null;
  const bearing = coords && lat != null && lng != null ? bearingDeg(coords.latitude, coords.longitude, lat, lng) : null;
  const arrow = bearing != null && heading != null ? (bearing - heading + 360) % 360 : null;
  const accuracy = coords?.accuracy;
  const close = dist != null && accuracy != null && dist <= accuracy;
  return <JourneyScreen light title={place.name} intro={placeLocality(place)} parent={hubLink(place, date)}>
    {lat == null || lng == null ? <Text style={s.body}>This place has no map location yet.</Text> : <>
      <Text accessibilityRole="header" style={s.heading}>Distance and direction</Text>
      <Text style={s.body}>Use your location to see the distance and bearing to {place.name}. Location stays on this device while this screen is open.</Text>
      {status === "denied" && <>
        <Text style={s.body} accessibilityRole="alert">Location permission is off. You can still open directions in Maps.</Text>
        {Platform.OS !== "web" && <Action title="Open settings" onPress={() => void Linking.openSettings().catch(() => setStatus("error"))} />}
      </>}
      {status === "error" && <Text style={s.body} accessibilityRole="alert">Couldn’t read your location. Check that location services are on.</Text>}
      {status === "tracking" || status === "asking" ? <>
        {dist == null ? <View style={s.row}><ActivityIndicator color={G.action} /><Text style={s.body}>Waiting for location…</Text></View> :
          <View style={s.group}>
            {arrow != null && !close && <View style={{ alignSelf: "center", transform: [{ rotate: `${arrow - 45}deg` }] }}
              accessible accessibilityLabel={`Direction arrow, ${Math.round(arrow)} degrees from where your phone points`}>
              <Navigation color={G.action} fill={G.action} size={96} />
            </View>}
            <Text style={s.heading} accessibilityLiveRegion="polite">{close ? "Within the accuracy of your location" : `${formatDistance(dist)} away`}</Text>
            {!close && bearing != null && <Text style={s.body}>Bearing · {Math.round(bearing)}° clockwise from north</Text>}
            {accuracy != null && <Text style={s.secondary}>Location accuracy · about {Math.round(accuracy)} m</Text>}
            {headingAccuracy != null && headingAccuracy < 2 && <Text style={s.secondary}>Move your phone in a figure eight to calibrate the compass.</Text>}
          </View>}
        <Action title="Stop location" onPress={stop} />
      </> : <Action variant="primary" title={status === "idle" ? "Use my location" : "Try again"} onPress={start} />}
      <Directions lat={lat} lng={lng} />
    </>}
    <LocalClothing city={place.cityName} state={place.stateName} />
    <Action title="Scan a monument" onPress={() => router.push({
      pathname: "/scanner", params: { city: place.cityName ?? "", date },
    })} />
    <Action title="Explore around this place" onPress={() => router.push(hubLink(place, date, "nearby"))} />
  </JourneyScreen>;
}
