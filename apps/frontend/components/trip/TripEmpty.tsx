import { router } from "expo-router";
import { PlanningDesk, DeskButton, desk } from "./PlanningDesk";
import Text from "../common/ReadableText";

export default function TripEmpty({ title, message }: { title: string; message: string }) {
  return <PlanningDesk title="Your itinerary" heading={title}
    onBack={() => router.canGoBack() ? router.back() : router.replace("/trips")}>
    <Text style={desk.text}>{message}</Text>
    <DeskButton title="Plan a trip" onPress={() => router.replace("/state-selector")} />
    <DeskButton title="Saved trips" quiet onPress={() => router.replace("/trips")} />
  </PlanningDesk>;
}
