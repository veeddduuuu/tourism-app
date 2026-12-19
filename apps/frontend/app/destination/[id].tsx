import { useLocalSearchParams } from "expo-router";
import PlaceJourney from "../../components/place/PlaceJourney";
import type { PlaceParams } from "../../components/place/placeContext";

export default function DestinationDetails() {
  return <PlaceJourney params={useLocalSearchParams<PlaceParams>()} route="destination" />;
}
