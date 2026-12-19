import { useLocalSearchParams } from "expo-router";
import PlaceJourney from "../components/place/PlaceJourney";
import type { PlaceParams } from "../components/place/placeContext";

export default function PlaceHubScreen() {
  return <PlaceJourney params={useLocalSearchParams<PlaceParams>()} route="hub" />;
}
