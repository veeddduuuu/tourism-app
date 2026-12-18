import { router, useLocalSearchParams, type Href } from "expo-router";
import JourneyScreen, { Action } from "../../components/common/JourneyScreen";
import { SHOWCASE } from "../../constants/showcase";
import Suvidha from "../../components/previews/Suvidha";
import TravelJournal from "../../components/previews/TravelJournal";
import Wardrobe from "../../components/previews/Wardrobe";
import { Platform } from "react-native";

export default function FeatureDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === "suvidha") return <Suvidha />;
  if (id === "safarnama") return <TravelJournal />;
  if (id === "wardrobe" || id === "try-on") return <Wardrobe />;
  const feature = SHOWCASE.find((item) => item.id === id);
  const route = id === "cinema" ? "/cinema" : id === "monument-ar" ? "/monument-time" : feature?.route;
  const available = route && (id !== "offline" || Platform.OS === "web");
  return (
    <JourneyScreen
      light
      parent="/showcase"
      title={available ? "Open this feature" : "Feature unavailable"}
      intro={
        available
          ? undefined
          : "This link isn’t available here. Browse the guide to find another way to explore."
      }
    >
      {available && (
        <Action
          variant="primary"
          title={
            "Open " +
            (id === "cinema"
              ? "Photo gallery"
              : id === "monument-ar"
                ? "Taj Mahal through time"
                : feature?.title)
          }
          onPress={() => router.replace(route as Href)}
        />
      )}
      <Action title="Feature guide" onPress={() => router.replace("/showcase")} />
    </JourneyScreen>
  );
}
